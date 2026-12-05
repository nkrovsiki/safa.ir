import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, mkdir, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApp } from '../app/server/app.js'
import { hashPassword, normalizePassword, passwordMeetsPolicy } from '../app/server/auth/password.js'
import { validateAdminDestination } from '../app/shared/admin-paths.js'

const password = randomBytes(24).toString('base64url')
const admin = {
  ADMIN_AUTH_ENABLED: 'true',
  ADMIN_AUTH_MODE: 'local',
  ADMIN_USERNAME: 'test-' + randomBytes(8).toString('hex'),
  ADMIN_PASSWORD_HASH: await hashPassword(password),
  SESSION_SECRET: randomBytes(32).toString('hex'),
}
const authPath = '/api/admin/auth/'
const dashboard = '/api/admin/dashboard'
const minute = 60_000

function cookieValue(response) {
  const value = response.headers.get('set-cookie')
  assert.ok(value)
  return value.split(';')[0]
}

async function fixture(context, options = {}) {
  const events = []
  let time = Date.now()
  const server = createApp({ env: admin, now: () => time, log: event => events.push(event), ...options }).listen(0, '127.0.0.1')
  context.after(() => new Promise(resolve => server.close(resolve)))
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port

  function request(path, { method = 'GET', body, raw, cookie, token, originHeader = origin, headers } = {}) {
    return fetch(origin + path, {
      method, redirect: 'manual',
      headers: {
        ...(method !== 'GET' && originHeader ? { Origin: originHeader } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(token ? { 'X-CSRF-Token': token } : {}),
        ...headers,
      },
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    })
  }

  async function csrf() {
    const response = await request(authPath + 'csrf')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return { cookie: cookieValue(response), token: (await response.json()).csrfToken }
  }

  async function login(overrides = {}, previous) {
    const authorization = previous ?? await csrf()
    return request(authPath + 'login', { method: 'POST', ...authorization, body: {
      username: admin.ADMIN_USERNAME, password, remember: false, ...overrides,
    } })
  }
  return { request, login, csrf, events, advance: duration => { time += duration } }
}

test('missing or invalid configuration fails closed without disabling public health', async context => {
  for (const options of [
    { env: {} },
    { env: { ...admin, SESSION_SECRET: 'placeholder' } },
    { env: { ...admin, ADMIN_PASSWORD_HASH: 'placeholder' } },
    { env: { ...admin, ADMIN_AUTH_MODE: 'public' } },
    { env: { ...admin, DEBUG: '*' } },
    { host: '0.0.0.0' },
  ]) {
    const { request } = await fixture(context, options)
    const response = await request(dashboard)
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { code: 'admin_unavailable' })
    assert.deepEqual(await (await request('/api/health')).json(), { status: 'ok' })
  }
})

test('direct requests cannot access current or future admin APIs without a valid session', async context => {
  const { request } = await fixture(context)
  for (const path of [dashboard, '/api/admin/future', authPath + 'session']) {
    const response = await request(path, { cookie: 'safa.admin.sid=unrecognized' })
    assert.equal(response.status, 401)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.get('set-cookie'), null)
  }
  assert.equal((await request(dashboard)).status, 401)
  assert.equal((await request(authPath + 'logout')).status, 401)
})

test('login rotates both identifiers and logout revokes a persistent session', async context => {
  const { request, login, csrf, events } = await fixture(context)
  const previous = await csrf()
  const response = await login({ remember: true, next: '/admin/orders?tab=active' }, previous)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { redirectTo: '/admin/orders?tab=active' })
  const cookie = cookieValue(response)
  assert.ok(cookie !== previous.cookie)
  const flags = response.headers.get('set-cookie')
  assert.match(flags, /Path=\/; Expires=.*; HttpOnly; SameSite=Strict/)
  assert.ok(!/Domain=|; Secure/.test(flags))
  const expiry = new Date(/Expires=([^;]+)/.exec(flags)[1]).getTime() - Date.now()
  assert.ok(expiry > 7 * 24 * 60 * minute - 5_000 && expiry <= 7 * 24 * 60 * minute)
  assert.equal((await request(dashboard, { cookie: previous.cookie })).status, 401)
  assert.equal((await login({}, previous)).status, 403)

  const status = await request(dashboard, { cookie })
  assert.equal(status.status, 200)
  assert.equal(status.headers.get('set-cookie'), null)
  const state = await status.json()
  assert.equal(state.admin.username, admin.ADMIN_USERNAME)
  assert.ok(state.csrfToken !== previous.token)
  assert.deepEqual(Object.keys(state.admin), ['username'])
  assert.equal((await request(authPath + 'logout', { method: 'POST', cookie, token: previous.token })).status, 403)
  assert.equal((await request(authPath + 'logout', { cookie })).status, 404)
  assert.equal((await request('/api/admin/future', { method: 'POST', cookie })).status, 403)
  assert.equal((await request('/api/admin/future', { cookie })).status, 404)

  const logout = () => request(authPath + 'logout', { method: 'POST', cookie, token: state.csrfToken })
  const result = await logout()
  assert.equal(result.status, 204)
  assert.match(result.headers.get('set-cookie'), /^safa\.admin\.sid=; Path=\/; Expires=.*1970.*; HttpOnly; SameSite=Strict/)
  assert.equal((await request(dashboard, { cookie })).status, 401)
  assert.equal((await logout()).status, 401)
  assert.ok(events.some(event => event.event === 'logout'))
  assert.ok(events.every(event => Object.keys(event).join(',') === 'area,event,at'))
})

test('parallel login from one anonymous session creates one authenticated session', async context => {
  const { login, csrf } = await fixture(context)
  const previous = await csrf()
  const responses = await Promise.all([login({}, previous), login({}, previous)])
  assert.equal(responses.filter(response => response.status === 200).length, 1)
  assert.ok(responses.every(response => [200, 403, 429].includes(response.status)))
})

test('ordinary session uses a transient cookie and expires after 30 idle minutes', async context => {
  const { request, login, advance } = await fixture(context)
  const response = await login()
  assert.equal(response.status, 200)
  assert.ok(!response.headers.get('set-cookie').includes('Expires='))
  const cookie = cookieValue(response)
  advance(29 * minute)
  assert.equal((await request(authPath + 'session', { cookie })).status, 200)
  advance(minute)
  assert.equal((await request(authPath + 'session', { cookie })).status, 401)
  assert.equal((await request(authPath + 'logout', { method: 'POST', cookie })).status, 401)
})

test('dashboard activity cannot extend the 8-hour or 7-day absolute deadline', async context => {
  const { request, login, advance } = await fixture(context)
  const ordinary = cookieValue(await login())
  for (let count = 0; count < 16; count++) {
    advance(29 * minute)
    assert.equal((await request(dashboard, { cookie: ordinary })).status, 200)
  }
  advance(16 * minute)
  assert.equal((await request(dashboard, { cookie: ordinary })).status, 401)

  const remembered = cookieValue(await login({ remember: true }))
  advance(7 * 24 * 60 * minute - 1000)
  const beforeExpiry = await request(dashboard, { cookie: remembered })
  assert.equal(beforeExpiry.status, 200)
  assert.equal(beforeExpiry.headers.get('set-cookie'), null)
  advance(1000)
  assert.equal((await request(authPath + 'session', { cookie: remembered })).status, 401)
})

test('restarting drops old sessions and a changed configuration fails closed', async context => {
  let isCurrent = true
  const original = await fixture(context, { isCurrent: () => isCurrent })
  const cookie = cookieValue(await original.login({ remember: true }))
  const restarted = await fixture(context)
  assert.equal((await restarted.request(dashboard, { cookie })).status, 401)
  isCurrent = false
  assert.equal((await original.request(dashboard, { cookie })).status, 503)
})

test('origin, CSRF and input checks reject requests before password verification', async context => {
  const { request, csrf, events } = await fixture(context)
  const credentials = await csrf()
  const body = { username: admin.ADMIN_USERNAME, password, remember: false }
  const post = changes => request(authPath + 'login', { method: 'POST', ...credentials, body, ...changes })
  for (const changes of [
    { originHeader: null }, { originHeader: 'http://example.test' }, { token: undefined },
    { headers: { 'Sec-Fetch-Site': 'same-site' } }, { headers: { 'X-Forwarded-For': '127.0.0.1' } },
  ]) assert.equal((await post(changes)).status, 403)
  for (const changes of [
    { body: { ...body, role: 'admin' } }, { body: { ...body, remember: 'true' } },
    { body: { ...body, username: '', password: '' } }, { raw: '{' },
    { body: { ...body, username: '<username>' } },
  ]) assert.equal((await post(changes)).status, 400)
  assert.equal((await post({ body: { ...body, password: 'x'.repeat(5000) } })).status, 413)
  assert.equal((await post({ headers: { 'Content-Type': 'text/plain' } })).status, 415)
  assert.equal((await request(authPath + 'csrf', { headers: { Origin: 'http://example.test' } })).status, 403)
  assert.ok(events.every(event => event.event !== 'login_failed' && event.event !== 'login_succeeded'))
})

test('unknown accounts and wrong passwords have the same response, and limits recover', async context => {
  const { login, csrf, advance } = await fixture(context)
  const previous = await csrf()
  const unknown = await login({ username: 'unknown-admin' }, previous)
  const invalid = await login({ password: 'incorrect password' }, previous)
  assert.equal(unknown.status, 401)
  assert.equal(invalid.status, 401)
  assert.equal(await unknown.text(), await invalid.text())
  for (let count = 0; count < 4; count++) {
    assert.equal((await login({ password: 'incorrect password' }, previous)).status, 401)
  }
  const blocked = await login({}, previous)
  assert.equal(blocked.status, 429)
  assert.equal(blocked.headers.get('retry-after'), '900')
  advance(15 * minute)
  assert.equal((await login()).status, 200)
})

test('the server falls back to the dashboard when it rejects a return destination', async context => {
  const { login, events } = await fixture(context)
  const response = await login({ next: 'https://example.test/admin/dashboard' })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { redirectTo: '/admin/dashboard' })
  assert.ok(events.some(event => event.event === 'redirect_rejected'))
})

test('attempting different account names still exhausts the IP budget', async context => {
  const { login, csrf } = await fixture(context)
  const previous = await csrf()
  for (let count = 0; count < 20; count++) {
    const response = await login({ username: 'different-' + count }, previous)
    assert.equal(response.status, 401)
  }
  assert.equal((await login({}, previous)).status, 429)
})

test('return paths stay inside admin and preserve validated Persian query values', () => {
  for (const invalid of [
    '//example.test/admin', 'javascript:example', '/administrator/dashboard', '/admin',
    '/admin/login', '/admin/LOGIN', '/admin/login/', '/admin/../home', '/admin/%2Fhome',
    '/admin/%252Fhome', '/admin\\dashboard', '/admin/dashboard#fragment', '/admin/dashboard\n',
    '/admin/dashboard?x=%', '/admin/dashboard?x=%00', '/admin/dashboard?x=%252F', '/admin/dashboard?x=<tag>',
  ]) assert.equal(validateAdminDestination(invalid), null)
  assert.equal(validateAdminDestination('/admin/orders?note=صفا'), '/admin/orders?note=%D8%B5%D9%81%D8%A7')
  assert.equal(validateAdminDestination('/admin/dashboard?tab=active&sort=old'), '/admin/dashboard?tab=active&sort=old')
})

test('the setup policy allows long Persian passwords and rejects obvious guesses', () => {
  assert.ok(passwordMeetsPolicy(normalizePassword('عبارت بلند آزمایشی برای ورود مدیر'), 'review-user'))
  assert.ok(!passwordMeetsPolicy(normalizePassword('password12345678'), 'review-user'))
  assert.ok(!passwordMeetsPolicy(normalizePassword('short'), 'review-user'))
  assert.equal(normalizePassword('x'.repeat(257)), null)
})

test('Express protects the admin HTML and serves a real 404 after authorization', async context => {
  const dist = await mkdtemp(join(tmpdir(), 'safa-admin-test-'))
  await mkdir(join(dist, 'admin'))
  const html = join(dist, 'admin', 'index.html')
  await writeFile(html, '<!doctype html><title>Test admin shell</title>')
  context.after(async () => {
    await unlink(html)
    await rmdir(join(dist, 'admin'))
    await rmdir(dist)
  })
  const { request, login } = await fixture(context, { dist })
  assert.equal((await request('/admin')).headers.get('location'), '/admin/login')
  assert.match((await request('/admin/dashboard')).headers.get('location'), /^\/admin\/login\?next=/)
  const loginPage = await request('/admin/login')
  assert.equal(loginPage.status, 200)
  assert.equal(loginPage.headers.get('cache-control'), 'no-store')
  assert.match(loginPage.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.doesNotMatch(loginPage.headers.get('content-security-policy'), /unsafe-inline|unsafe-eval/)
  assert.equal((await request('/%61dmin/index.html')).status, 404)
  const cookie = cookieValue(await login())
  assert.equal((await request('/admin', { cookie })).headers.get('location'), '/admin/dashboard')
  assert.equal((await request('/admin/login', { cookie })).headers.get('location'), '/admin/dashboard')
  assert.equal((await request('/admin/dashboard', { cookie })).status, 200)
  assert.equal((await request('/admin/orders', { cookie })).status, 404)
})
