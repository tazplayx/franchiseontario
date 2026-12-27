/**
 * Buyer accounts. Buyers sign in with a link sent to their email, so there is no password to store or lose.
 */
import { createHmac, timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'
import { sbSelect } from '@/lib/supabase-server'
import { linkSecret } from './security'

export const BUYER_COOKIE = 'fo_buyer'
const DAYS_30 = 30 * 24 * 60 * 60

export interface BuyerRow {
  id: string
  email: string
  name: string | null
  phone: string | null
  city: string | null
  investment_budget: string | null
  last_login_at: string | null
}

const sign = (body: string) => createHmac('sha256', linkSecret()).update(`buyer-session|${body}`).digest()

export function buyerCookie(id: string) {
  const body = `${Buffer.from(id).toString('base64url')}.${Date.now() + DAYS_30 * 1000}`
  return {
    name: BUYER_COOKIE,
    value: `${body}.${sign(body).toString('base64url')}`,
    options: { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge: DAYS_30 },
  }
}

export async function getBuyer(req: NextRequest): Promise<BuyerRow | null> {
  const token = req.cookies.get(BUYER_COOKIE)?.value
  if (!token) return null
  try {
    const [idPart, exp, sig] = token.split('.')
    if (!idPart || !exp || !sig || !(Number(exp) > Date.now())) return null
    const given = Buffer.from(sig, 'base64url')
    const expected = sign(`${idPart}.${exp}`)
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
    const id = Buffer.from(idPart, 'base64url').toString('utf8')
    return (await sbSelect<BuyerRow>('buyers', `id=eq.${encodeURIComponent(id)}&select=*`))[0] ?? null
  } catch {
    return null
  }
}
