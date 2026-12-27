/**
 * "An enquiry is waiting" emails to brands that have not joined.
 * They go out only when the owner has switched them on, a mailing address is set (Canada's
 * anti-spam law requires one), the address has not opted out, and the brand was not written to lately.
 */
import { FRANCHISE_DEV_EMAILS } from '@/data/franchise-emails'
import { sbInsert, sbSelect, sbDelete } from '@/lib/supabase-server'
import { inviteEmail } from './lead-emails'
import { seedListing } from './listings'
import { sendMail, siteUrl } from './mailer'
import { newId, normalEmail } from './security'
import { getSettings } from './settings'
import { createToken } from './tokens'

export const INVITE_GAP_DAYS = 7
export const INVITE_LIMIT = 4

export type InviteResult =
  | 'sent' | 'off' | 'no-address' | 'no-mailing-address' | 'opted-out' | 'too-soon' | 'limit-reached' | 'not-sent'

export const INVITE_TEXT: Record<InviteResult, string> = {
  sent: 'The brand was emailed an invitation to sign up. It does not include the buyer\'s details.',
  off: 'The brand was not emailed, because invitations are switched off.',
  'no-address': 'The brand was not emailed, because there is no contact address for it yet.',
  'no-mailing-address': 'The brand was not emailed, because the site\'s mailing address is not set.',
  'opted-out': 'The brand was not emailed, because it asked for no more invitations.',
  'too-soon': `The brand was not emailed again, because it had an invitation in the last ${INVITE_GAP_DAYS} days.`,
  'limit-reached': `The brand was not emailed, because it has already had ${INVITE_LIMIT} invitations.`,
  'not-sent': 'The invitation could not be sent.',
}

export async function brandContact(franchiseId: string): Promise<string> {
  const [row] = await sbSelect<{ email: string }>('brand_contacts', `franchise_id=eq.${encodeURIComponent(franchiseId)}&select=email`)
  return normalEmail(row?.email) || normalEmail(FRANCHISE_DEV_EMAILS[franchiseId]) || normalEmail(seedListing(franchiseId)?.email)
}

export async function inviteBrand(franchiseId: string, franchiseName: string): Promise<InviteResult> {
  if (!(await getSettings()).leadInvites) return 'off'
  const mailingAddress = (process.env.BUSINESS_MAILING_ADDRESS ?? '').trim()
  if (!mailingAddress) return 'no-mailing-address'
  const email = await brandContact(franchiseId)
  if (!email) return 'no-address'

  const e = encodeURIComponent(email)
  const [optedOut, past] = await Promise.all([
    sbSelect('email_suppressions', `email=eq.${e}&select=email`),
    // By address as well as by brand: one office can look after several brands
    sbSelect<{ sent_at: string }>('lead_invites', `or=(franchise_id.eq.${encodeURIComponent(`"${franchiseId}"`)},email.eq.${encodeURIComponent(`"${email}"`)})&order=sent_at.desc&select=sent_at&limit=${INVITE_LIMIT}`),
  ])
  if (optedOut.length) return 'opted-out'
  if (past.length >= INVITE_LIMIT) return 'limit-reached'
  if (past[0] && Date.now() - Date.parse(past[0].sent_at) < INVITE_GAP_DAYS * 86400000) return 'too-soon'

  const waiting = await sbSelect('leads', `franchise_id=eq.${encodeURIComponent(franchiseId)}&unlocked_at=is.null&select=id&limit=99`)
  const token = createToken('unsubscribe', email)
  const unsubscribeUrl = `${siteUrl()}/unsubscribe?token=${encodeURIComponent(token)}`
  const mail = inviteEmail({ franchiseId, franchiseName, waiting: Math.max(1, waiting.length), unsubscribeUrl, mailingAddress })

  // Recorded first and then checked, so of two enquiries at the same moment only one sends
  const id = newId('invite')
  await sbInsert('lead_invites', { id, franchise_id: franchiseId, email })
  const since = new Date(Date.now() - INVITE_GAP_DAYS * 86400000).toISOString()
  const recent = await sbSelect<{ id: string }>('lead_invites', `email=eq.${e}&sent_at=gt.${encodeURIComponent(since)}&order=sent_at.asc,id.asc&select=id&limit=1`)
  if (recent[0] && recent[0].id !== id) {
    await sbDelete('lead_invites', `id=eq.${encodeURIComponent(id)}`)
    return 'too-soon'
  }
  const result = await sendMail({
    to: email,
    ...mail,
    headers: {
      'List-Unsubscribe': `<${siteUrl()}/api/unsubscribe?token=${encodeURIComponent(token)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  })
  if (result.sent) return 'sent'
  await sbDelete('lead_invites', `id=eq.${encodeURIComponent(id)}`)
  return 'not-sent'
}
