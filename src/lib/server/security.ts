import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'

/** Escape anything typed by a person before it goes into an HTML email. */
export function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** One trimmed line of text, cut to `max`. Line breaks go too, so nothing can add an email header. */
export function line(v: unknown, max = 200): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : ''
}

/** Several lines of text, cut to `max`. */
export function text(v: unknown, max = 5000): string {
  return typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max) : ''
}

const EMAIL_RE = /^[^\s@<>(),;:"'\\[\]]+@[^\s@<>(),;:"'\\[\]]+\.[a-z]{2,}$/i

export function normalEmail(v: unknown): string {
  const e = typeof v === 'string' ? v.trim().toLowerCase() : ''
  return e.length <= 254 && EMAIL_RE.test(e) ? e : ''
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${randomBytes(6).toString('hex')}`
}

/** The secret behind emailed links. Never falls back to a value that is in the code. */
export function linkSecret(): string {
  const s = process.env.HMAC_SECRET ?? ''
  if (s.length < 32 || s.startsWith('change-me')) throw new Error('HMAC_SECRET is missing or too short')
  return s
}

export function clientIp(req: NextRequest): string {
  // Vercel sets x-real-ip itself, so a visitor cannot forge it
  return req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
}

/** Addresses are only ever stored as a keyed hash. */
export function ipHash(req: NextRequest): string {
  const key = process.env.HMAC_SECRET || process.env.ADMIN_SESSION_SECRET || ''
  return key ? createHmac('sha256', key).update(clientIp(req)).digest('hex').slice(0, 24) : 'unkeyed'
}

export function sameText(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb)
}

export function safeUrl(v: unknown): string {
  const raw = line(v, 500)
  if (!raw) return ''
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.toString() : ''
  } catch {
    return ''
  }
}
