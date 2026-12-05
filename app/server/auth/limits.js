import { minute } from './sessions.js'

class WindowLimit {
  #buckets = new Map()

  constructor(maximum, duration, capacity) {
    this.maximum = maximum
    this.duration = duration
    this.capacity = capacity
  }

  retryAfter(key, now) {
    const bucket = this.#buckets.get(key)
    if (bucket && bucket.until > now) {
      return bucket.count >= this.maximum ? bucket.until - now : 0
    }
    if (this.#buckets.size < this.capacity) return 0

    let earliest = Infinity
    for (const [name, entry] of this.#buckets) {
      if (entry.until <= now) this.#buckets.delete(name)
      else earliest = Math.min(earliest, entry.until)
    }
    return this.#buckets.size === this.capacity ? earliest - now : 0
  }

  take(key, now) {
    const bucket = this.#buckets.get(key)
    if (bucket && bucket.until > now) bucket.count++
    else this.#buckets.set(key, { count: 1, until: now + this.duration })
  }

  clear(key) {
    this.#buckets.delete(key)
  }
}

export function createLimits(now) {
  const requests = new WindowLimit(120, minute, 16)
  const byIp = new WindowLimit(20, 15 * minute, 16)
  const byAccount = new WindowLimit(5, 15 * minute, 64)
  const global = new WindowLimit(40, 15 * minute, 1)
  const verifying = new Set()

  return {
    request(ip) {
      const time = now()
      const retry = requests.retryAfter(ip, time)
      if (!retry) requests.take(ip, time)
      return retry
    },
    begin(ip, username, sessionId) {
      if (verifying.size >= 2 || verifying.has(sessionId)) return { retry: 1000 }
      const time = now()
      const retry = Math.max(byIp.retryAfter(ip, time), byAccount.retryAfter(username, time), global.retryAfter('login', time))
      if (retry) return { retry }

      byIp.take(ip, time)
      byAccount.take(username, time)
      global.take('login', time)
      verifying.add(sessionId)
      return {
        release() { verifying.delete(sessionId) },
        resetAccount() { byAccount.clear(username) },
      }
    },
  }
}
