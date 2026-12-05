import { randomBytes } from 'node:crypto'
import { open, stat } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { normalizeUsername, parsePasswordHash, supportsArgon2, verifyPassword } from './password.js'

export const adminEnvFile = new URL('../../../.env.admin.local', import.meta.url)
export const adminEnvKeys = ['ADMIN_AUTH_ENABLED', 'ADMIN_AUTH_MODE', 'ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH', 'SESSION_SECRET']
export const defaultHost = '127.0.0.1'

function fingerprint(info) {
  return [info.ino, info.size, info.mtimeNs, info.ctimeNs].join(',')
}

export async function readAdminEnvironment(environment) {
  if (adminEnvKeys.some(key => Object.hasOwn(environment, key))) return { env: environment }

  let handle
  try {
    handle = await open(adminEnvFile, 'r')
    const before = await handle.stat({ bigint: true })
    const stamp = fingerprint(before)
    if (!before.isFile() || before.size > 4096n) throw new Error('invalid environment file')
    const values = parseEnv(await handle.readFile('utf8'))
    if (fingerprint(await handle.stat({ bigint: true })) !== stamp) throw new Error('environment file changed')
    const adminValues = Object.fromEntries(adminEnvKeys.map(key => [key, values[key]]))
    return {
      env: { ...environment, ...adminValues },
      async isCurrent() {
        try {
          return fingerprint(await stat(adminEnvFile, { bigint: true })) === stamp
        } catch {
          return false
        }
      },
    }
  } catch (error) {
    return { env: environment, environmentError: error.code !== 'ENOENT' }
  } finally {
    await handle?.close()
  }
}

export function configureAdmin({ env, host, environmentError, isCurrent = () => true }) {
  if (environmentError) return { issue: 'configuration_unreadable' }
  if (env.ADMIN_AUTH_ENABLED !== 'true') return { issue: 'disabled' }
  if (env.ADMIN_AUTH_MODE !== 'local' || host !== defaultHost || env.DEBUG || !supportsArgon2) {
    return { issue: 'unsupported_local_configuration' }
  }

  const username = normalizeUsername(env.ADMIN_USERNAME)
  const verifier = parsePasswordHash(env.ADMIN_PASSWORD_HASH)
  const secret = env.SESSION_SECRET
  if (!username || username !== env.ADMIN_USERNAME || !verifier ||
    typeof secret !== 'string' || !/^[0-9a-f]{64}$/.test(secret) || new Set(secret).size < 8) {
    return { issue: 'invalid_credentials_configuration' }
  }

  const principal = Object.freeze({ username, role: 'admin' })
  const dummyVerifier = { salt: randomBytes(16), tag: randomBytes(32) }
  const credentials = {
    async authenticate(candidate, password) {
      const matches = candidate === username
      const valid = await verifyPassword(password, matches ? verifier : dummyVerifier)
      return matches && valid ? principal : null
    },
    permits(candidate) {
      return candidate?.username === username && candidate.role === 'admin'
    },
  }
  return { secret, credentials, isCurrent }
}
