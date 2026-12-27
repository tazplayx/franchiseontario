import type { NextRequest } from 'next/server'
import { FRANCHISOR_COOKIE, FRANCHISOR_SESSION_MS, verifyFranchisorToken } from '@/lib/franchisor-session'
import { sbSelect } from '@/lib/supabase-server'
import type { AccountRow } from '@/lib/server/accounts'

/** The signed-in brand account, or null. It may still be waiting for approval: check `status`. */
export async function getFranchisorAccount(req: NextRequest): Promise<AccountRow | null> {
  const token = req.cookies.get(FRANCHISOR_COOKIE)?.value
  const email = await verifyFranchisorToken(token)
  if (!email) return null
  const account = (await sbSelect<AccountRow>('accounts', `email=eq.${encodeURIComponent(email)}&select=*`))[0]
  if (!account || account.status === 'unverified') return null
  const issued = Number(token!.split('.')[1]) - FRANCHISOR_SESSION_MS
  if (account.password_changed_at && issued < Date.parse(account.password_changed_at)) return null
  return account
}

/** Only an account we have checked may see enquiries, edit the page or pay. */
export async function getActiveAccount(req: NextRequest): Promise<AccountRow | null> {
  const account = await getFranchisorAccount(req)
  return account?.status === 'active' ? account : null
}

/** Premium and Enterprise memberships include unlimited lead access. */
export function includesLeadAccess(tier: string): boolean {
  return tier === 'premium' || tier === 'enterprise'
}

export const LEAD_PRICE_CENTS = Number(process.env.LEAD_PRICE_CENTS ?? 7500) // default $75 CAD per lead
