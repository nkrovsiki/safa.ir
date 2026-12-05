import { randomBytes, timingSafeEqual } from 'node:crypto'
import * as crypto from 'node:crypto'
import { promisify } from 'node:util'

export const supportsArgon2 = typeof crypto.argon2 === 'function'
const derive = supportsArgon2 ? promisify(crypto.argon2) : null
const parameters = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 }
const hashPrefix = '$argon2id$v=19$m=19456,t=2,p=1$'
const hashPattern = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$([A-Za-z0-9+/]{22})\$([A-Za-z0-9+/]{43})$/

export function normalizeUsername(value) {
  if (typeof value !== 'string' || value.length > 64) return null
  const username = value.trim()
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/.test(username) ? username.toLowerCase() : null
}

export function normalizePassword(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512 || !value.isWellFormed()) return null
  const password = value.normalize('NFC')
  if ([...password].length > 256 || Buffer.byteLength(password) > 1024) return null
  return password
}

export function passwordMeetsPolicy(password, username) {
  if (!password || [...password].length < 15 || !password.trim() || /[\p{Cc}]/u.test(password)) return false
  const compact = password.toLowerCase().replace(/[\s._!-]+/g, '')
  const account = username.replace(/[._-]/g, '')
  const common = /^(?:password(?:password)?|qwerty(?:qwerty)?|letmein|welcome(?:welcome)?|administrator|admin(?:admin)?|safa(?:safa)?|iloveyou|correcthorsebatterystaple|رمزعبور|مدیر|صفا)[\p{N}]*$/u
  const sequence = /^[0-9]+$/.test(compact) &&
    ('0123456789'.repeat(27).includes(compact) || '9876543210'.repeat(27).includes(compact))
  return !common.test(compact) && !sequence &&
    !/^(.{1,4})\1{3,}$/u.test(compact) && compact.replace(/\p{N}+$/u, '') !== account
}

function unpaddedBase64(bytes) {
  return bytes.toString('base64').replace(/=+$/, '')
}

export function parsePasswordHash(value) {
  if (typeof value !== 'string') return null
  const match = hashPattern.exec(value)
  if (!match) return null
  const [, encodedSalt, encodedTag] = match
  const salt = Buffer.from(encodedSalt, 'base64')
  const tag = Buffer.from(encodedTag, 'base64')
  if (unpaddedBase64(salt) !== encodedSalt || unpaddedBase64(tag) !== encodedTag) return null
  if (salt.every(byte => byte === salt[0]) || tag.every(byte => byte === tag[0])) return null
  return { salt, tag }
}

async function deriveTag(password, salt) {
  const message = Buffer.from(password, 'utf8')
  try {
    return await derive('argon2id', { ...parameters, message, nonce: salt })
  } finally {
    message.fill(0)
  }
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const tag = await deriveTag(password, salt)
  return hashPrefix + unpaddedBase64(salt) + '$' + unpaddedBase64(tag)
}

export async function verifyPassword(password, { salt, tag }) {
  const actual = await deriveTag(password, salt)
  try {
    return timingSafeEqual(actual, tag)
  } finally {
    actual.fill(0)
  }
}
