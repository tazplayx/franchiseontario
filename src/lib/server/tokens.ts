/**
 * Signed links for email: confirm an address, reset a password, sign a buyer in, stop invitations.
 * Each token names its purpose, so one kind can never be used as another.
 * `state` ties a token to something that changes once it is used, which makes it single use.
 */
import { createHmac, timingSafeEqual } from 'crypto'
import { linkSecret } from './security'

export type TokenPurpose = 'verify' | 'reset' | 'buyer' | 'unsubscribe'

const MINUTES = 60 * 1000
const LIFETIME: Record<TokenPurpose, number> = {
  verify: 24 * 60 * MINUTES,
  reset: 60 * MINUTES,
  buyer: 30 * MINUTES,
  unsubscribe: 2 * 365 * 24 * 60 * MINUTES,
}

function sign(purpose: TokenPurpose, email: string, issued: number, state: string): Buffer {
  return createHmac('sha256', linkSecret()).update(JSON.stringify([purpose, email, issued, state])).digest()
}

export function createToken(purpose: TokenPurpose, email: string, state = ''): string {
  const issued = Date.now()
  const sig = sign(purpose, email, issued, state).toString('base64url')
  return `${Buffer.from(email).toString('base64url')}.${issued.toString(36)}.${sig}`
}

/** The email a token was made for, before its signature is checked. Only for looking up `state`. */
export function tokenEmail(token: unknown): string {
  if (typeof token !== 'string' || token.length > 700) return ''
  try { return Buffer.from(token.split('.')[0], 'base64url').toString('utf8') } catch { return '' }
}

export function checkToken(purpose: TokenPurpose, token: unknown, state = ''): string | null {
  if (typeof token !== 'string' || token.length > 700) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const email = tokenEmail(token)
  const issued = parseInt(parts[1], 36)
  if (!email || !Number.isFinite(issued)) return null
  if (issued > Date.now() + MINUTES || Date.now() - issued > LIFETIME[purpose]) return null
  const given = Buffer.from(parts[2], 'base64url')
  const expected = sign(purpose, email, issued, state)
  return given.length === expected.length && timingSafeEqual(given, expected) ? email : null
}
