import { randomBytes } from 'node:crypto'
import { open, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { parseEnv } from 'node:util'
import { adminEnvFile, adminEnvKeys } from '../app/server/auth/config.js'
import { hashPassword, normalizePassword, normalizeUsername, passwordMeetsPolicy, supportsArgon2 } from '../app/server/auth/password.js'

class SetupError extends Error {}

async function prompt(label, hidden = false) {
  const muted = new Writable({ write(_chunk, _encoding, done) { done() } })
  const reader = createInterface({ input: process.stdin, output: hidden ? muted : process.stderr, terminal: true, historySize: 0 })
  const controller = new AbortController()
  reader.once('SIGINT', () => controller.abort())
  reader.once('close', () => controller.abort())
  try {
    if (hidden) process.stderr.write(label)
    return await reader.question(hidden ? '' : label, { signal: controller.signal })
  } catch {
    throw new SetupError('راه‌اندازی لغو شد.')
  } finally {
    reader.close()
    if (hidden) process.stderr.write('\n')
  }
}

async function currentFile(file) {
  try {
    return await readFile(file, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function setup() {
  const args = process.argv.slice(2)
  const rotate = args.length === 1 && args[0] === '--rotate'
  if (args.length && !rotate) throw new SetupError('فقط گزینهٔ --rotate پذیرفته می‌شود.')
  if (!process.stdin.isTTY || !process.stderr.isTTY) throw new SetupError('راه‌اندازی را در ترمینال تعاملی اجرا کنید.')
  if (!supportsArgon2) throw new SetupError('این فرایند به نسخه‌ای از Node.js با Argon2 نیاز دارد.')

  const previous = await currentFile(adminEnvFile)
  if (previous !== null && !rotate) {
    throw new SetupError('حساب محلی قبلاً تنظیم شده است. برای جایگزینی تنظیمات از --rotate استفاده کنید.')
  }
  if (rotate && previous === null) throw new SetupError('برای ایجاد حساب تازه، دستور را بدون --rotate اجرا کنید.')
  if (previous !== null && Object.keys(parseEnv(previous)).some(key => !adminEnvKeys.includes(key))) {
    throw new SetupError('فایل حساب محلی دارای تنظیمات دیگری است. ابتدا آن را بررسی کنید.')
  }
  if (process.env.DEBUG || adminEnvKeys.some(key => Object.hasOwn(process.env, key))) {
    throw new SetupError('ابتدا متغیرهای محیطی حساب مدیر و DEBUG را از محیط این ترمینال پاک کنید.')
  }

  const username = normalizeUsername(await prompt('نام کاربری (۳ تا ۶۴ نویسهٔ لاتین): '))
  if (!username) throw new SetupError('نام کاربری نامعتبر است.')
  const password = normalizePassword(await prompt('رمز عبور (حداقل ۱۵ نویسه، ورودی مخفی): ', true))
  if (!passwordMeetsPolicy(password, username)) {
    throw new SetupError('یک عبارت عبور طولانی‌تر و کمتر قابل حدس انتخاب کنید.')
  }
  if (password !== normalizePassword(await prompt('تکرار رمز عبور: ', true))) {
    throw new SetupError('رمز عبور و تکرار آن یکسان نیستند.')
  }

  const settings = [
    'ADMIN_AUTH_ENABLED=true',
    'ADMIN_AUTH_MODE=local',
    'ADMIN_USERNAME=' + username,
    "ADMIN_PASSWORD_HASH='" + await hashPassword(password) + "'",
    'SESSION_SECRET=' + randomBytes(32).toString('hex'),
    '',
  ].join('\n')

  const lockFile = new URL('.env.admin.local.lock', adminEnvFile)
  const temporary = new URL('.env.admin.local.tmp-' + randomBytes(12).toString('hex'), adminEnvFile)
  const lock = await open(lockFile, 'wx', 0o600)
  try {
    if (await currentFile(adminEnvFile) !== previous) throw new SetupError('فایل حساب تغییر کرده است. دستور را دوباره اجرا کنید.')
    await writeFile(temporary, settings, { flag: 'wx', mode: 0o600 })
    await rename(temporary, adminEnvFile)
  } finally {
    await unlink(temporary).catch(() => {})
    await lock.close()
    await unlink(lockFile)
  }
  console.info('حساب مدیر محلی ذخیره شد. برای بارگیری تنظیمات، سرور را اجرا یا دوباره راه‌اندازی کنید.')
}

setup().catch(error => {
  console.error(error instanceof SetupError ? error.message : 'ذخیرهٔ تنظیمات حساب مدیر انجام نشد.')
  process.exitCode = 1
})
