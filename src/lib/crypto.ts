/**
 * 本機帳號用的密碼雜湊與復原碼。
 * 只在瀏覽器內運算（Web Crypto），不會把任何資料送出裝置。
 */

const encoder = new TextEncoder()

/** OWASP 建議的 PBKDF2-HMAC-SHA256 次數 */
export const KDF_ITERATIONS = 600_000

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

export function isCryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined' && typeof crypto.randomUUID === 'function'
}

export function uid(): string {
  return crypto.randomUUID()
}

function randomSalt(length = 16): string {
  return toBase64(crypto.getRandomValues(new Uint8Array(length)))
}

async function derive(secret: string, saltB64: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(saltB64), iterations },
    key,
    256,
  )
  return toBase64(new Uint8Array(bits))
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function hashSecret(secret: string): Promise<{ hash: string; salt: string }> {
  const salt = randomSalt()
  return { hash: await derive(secret, salt, KDF_ITERATIONS), salt }
}

export async function verifySecret(secret: string, salt: string, hash: string, iterations: number): Promise<boolean> {
  return constantTimeEqual(await derive(secret, salt, iterations), hash)
}

/** 32 個字元，去掉容易看錯的 0、O、1、I */
const RECOVERY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

/** 產生 8 碼復原碼，格式 XXXX-XXXX */
export function generateRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  // 256 可被 32 整除，取餘數不會有偏差
  const chars = Array.from(bytes, (b) => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length])
  return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`
}

/** 去掉空白與連字號、轉大寫，讓使用者輸入「8k3f 2qxp」也能比對 */
export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '')
}
