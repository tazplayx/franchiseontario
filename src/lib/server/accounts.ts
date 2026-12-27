/**
 * Brand accounts.
 *   unverified: signed up, email not confirmed yet
 *   pending:    email confirmed, but we still have to check that they work for the brand
 *   active:     may see the brand's enquiries, edit its page and pay for a plan
 */
import { createHash } from 'crypto'
import type { NextResponse } from 'next/server'
import { FRANCHISOR_COOKIE, FRANCHISOR_SESSION_MS, createFranchisorToken } from '@/lib/franchisor-session'
import { sbSelect, sbUpdate } from '@/lib/supabase-server'
import { ensureListingRow, getListingRow, refreshListings, seedListing } from './listings'
import { adminEmail, sendMail, siteUrl } from './mailer'
import { esc, line } from './security'
import { createToken } from './tokens'

export type AccountStatus = 'unverified' | 'pending' | 'active'

export interface AccountRow {
  id: string
  franchise_id: string
  franchise_name: string
  name: string
  email: string
  title: string | null
  password_hash: string
  tier: string
  status: AccountStatus
  verified_at: string | null
  password_changed_at: string | null
}

export const MIN_PASSWORD = 8

export async function accountByEmail(email: string): Promise<AccountRow | null> {
  if (!email) return null
  return (await sbSelect<AccountRow>('accounts', `email=eq.${encodeURIComponent(email)}&select=*`))[0] ?? null
}

/** Changes whenever the password does, so a link made with it works once. */
export const passwordMark = (a: Pick<AccountRow, 'password_hash'>) =>
  createHash('sha256').update(a.password_hash).digest('hex').slice(0, 24)

/** What the browser may know about the signed-in account. */
export const publicSession = (a: AccountRow) => ({
  franchiseId: a.franchise_id,
  franchiseName: a.franchise_name,
  email: a.email,
  name: a.name,
  tier: a.tier,
  status: a.status,
})

export async function signIn(res: NextResponse, email: string): Promise<boolean> {
  const token = await createFranchisorToken(email)
  if (!token) return false
  res.cookies.set(FRANCHISOR_COOKIE, token, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: FRANCHISOR_SESSION_MS / 1000 })
  // Tells the header there is someone to look up. It gives no access.
  res.cookies.set('fo_brand', '1', { secure: true, sameSite: 'lax', path: '/', maxAge: FRANCHISOR_SESSION_MS / 1000 })
  return true
}

const FREE_MAIL = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'hotmail.ca', 'live.com', 'live.ca', 'msn.com', 'yahoo.com', 'yahoo.ca', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'rogers.com', 'bell.net', 'sympatico.ca', 'gmx.com', 'mail.com', 'zoho.com', 'cogeco.ca', 'shaw.ca', 'telus.net', 'videotron.ca'])
/** Sites where many businesses have a page: matching one of these proves nothing. */
const SHARED_SITES = ['facebook.com', 'instagram.com', 'linkedin.com', 'cfa.ca', 'lookforafranchise.ca', 'wixsite.com', 'wordpress.com', 'squarespace.com', 'shopify.com', 'myshopify.com', 'google.com', 'godaddysites.com', 'weebly.com', 'blogspot.com', 'franchiseontario.com']

/** True when the email address is at the listing's own web domain. */
export function domainMatches(email: string, website: string): boolean {
  const mail = email.split('@')[1]?.toLowerCase() ?? ''
  let site = ''
  try { site = new URL(website).hostname.toLowerCase().replace(/^www\./, '') } catch { return false }
  if (!mail || !site.includes('.') || FREE_MAIL.has(mail)) return false
  if (SHARED_SITES.some((s) => site === s || site.endsWith(`.${s}`))) return false
  // "franchise.brand.ca" on the listing and "brand.ca" in the address are the same company,
  // but a bare ending such as "on.ca" or "co.uk" is not a company
  return mail === site || mail.endsWith(`.${site}`) || (site.endsWith(`.${mail}`) && !/^[a-z]{2,3}\.[a-z]{2}$/.test(mail))
}

function notice(title: string, paragraphs: string[], link?: { href: string; label: string }): { html: string; text: string } {
  const p = paragraphs.map((t) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#0a1428">${esc(t)}</p>`).join('')
  const a = link ? `<p style="margin:0 0 18px"><a href="${esc(link.href)}" style="display:inline-block;background:#d6000b;color:#fff;padding:13px 24px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px">${esc(link.label)}</a></p>` : ''
  return {
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden"><div style="background:#00228e;padding:20px 26px;color:#fff;font-weight:800;font-size:17px">${esc(title)}</div><div style="padding:26px;background:#fff">${p}${a}<p style="margin:0;font-size:12px;color:#64748b">FranchiseOntario.com</p></div></div>`,
    text: [title, ...paragraphs, link?.href ?? ''].filter(Boolean).join('\n\n'),
  }
}

export function sendNotice(to: string, subject: string, paragraphs: string[], link?: { href: string; label: string }, replyTo?: string) {
  return sendMail({ to, subject: line(subject, 180), ...notice(subject, paragraphs, link), ...(replyTo ? { replyTo } : {}) })
}

export async function tellAdmin(subject: string, paragraphs: string[], path: string, replyTo?: string): Promise<void> {
  if (adminEmail()) await sendNotice(adminEmail(), subject, paragraphs, { href: `${siteUrl()}${path}`, label: 'Open admin' }, replyTo)
}

export function sendConfirmEmail(a: Pick<AccountRow, 'email' | 'name' | 'franchise_name' | 'password_hash'>) {
  const token = createToken('verify', a.email, passwordMark(a))
  return sendNotice(a.email, 'Confirm your email address',
    [`Hi ${a.name},`, `Confirm this address to finish setting up your FranchiseOntario account for ${a.franchise_name}. The link works for 24 hours.`, 'If you did not sign up, ignore this email and nothing will happen.'],
    { href: `${siteUrl()}/verify-email?token=${encodeURIComponent(token)}`, label: 'Confirm my email' })
}

/** The brand is confirmed: open its page for editing, and hand over the enquiries that were waiting. */
export async function activate(a: AccountRow): Promise<void> {
  const now = new Date().toISOString()
  const id = encodeURIComponent(a.franchise_id)
  const autoApprove = process.env.AUTO_APPROVE_LISTINGS !== 'false'
  const existing = await getListingRow(a.franchise_id)
  if (!existing) await ensureListingRow(a.franchise_id, { name: a.name, franchiseName: a.franchise_name, email: a.email })
  else {
    await sbUpdate('listings', `id=eq.${id}`, {
      owner_verified: true, email: a.email, contact_name: a.name, updated_at: now,
      ...(seedListing(a.franchise_id) || autoApprove ? { status: 'approved' } : {}),
    })
  }
  await sbUpdate('accounts', `id=eq.${encodeURIComponent(a.id)}`, { status: 'active', verified_at: now })
  await sbUpdate('claims', `franchise_id=eq.${id}&claimant_email=eq.${encodeURIComponent(a.email)}&status=eq.pending`, { status: 'approved' })
  await sbUpdate('leads', `franchise_id=eq.${id}&brand_status=in.(waiting,invited)`, { brand_status: 'member' })
  refreshListings(a.franchise_id)
}

export async function waitingLeads(franchiseId: string): Promise<number> {
  return (await sbSelect('leads', `franchise_id=eq.${encodeURIComponent(franchiseId)}&select=id&limit=999`)).length
}

export async function hasActiveOwner(franchiseId: string, exceptAccountId = ''): Promise<boolean> {
  const rows = await sbSelect<{ id: string }>('accounts', `franchise_id=eq.${encodeURIComponent(franchiseId)}&status=eq.active&select=id`)
  return rows.some((r) => r.id !== exceptAccountId)
}
