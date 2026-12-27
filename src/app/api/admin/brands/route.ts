import { NextRequest, NextResponse } from 'next/server'
import { FRANCHISE_DEV_EMAILS } from '@/data/franchise-emails'
import { sbInsert, sbDelete, sbSelect } from '@/lib/supabase-server'
import { requireAdmin } from '@/lib/server/admin'
import { INVITE_TEXT, inviteBrand } from '@/lib/server/invites'
import { getListing } from '@/lib/server/listings'
import { normalEmail } from '@/lib/server/security'
import { getSettings } from '@/lib/server/settings'

export const dynamic = 'force-dynamic'

/** Admin: brands with enquiries that nobody has collected, and whether each can be invited. */
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const [leads, contacts, invites, optOuts, members, settings] = await Promise.all([
      sbSelect<{ franchise_id: string; franchise_name: string; submitted_at: string }>('leads', 'select=franchise_id,franchise_name,submitted_at&order=submitted_at.desc&limit=5000'),
      sbSelect<{ franchise_id: string; email: string }>('brand_contacts', 'select=franchise_id,email'),
      sbSelect<{ franchise_id: string; sent_at: string }>('lead_invites', 'select=franchise_id,sent_at&order=sent_at.desc&limit=5000'),
      sbSelect<{ email: string }>('email_suppressions', 'select=email'),
      sbSelect<{ franchise_id: string }>('accounts', 'status=eq.active&select=franchise_id'),
      getSettings(),
    ])
    const joined = new Set(members.map((m) => m.franchise_id))
    const out = new Set(optOuts.map((o) => o.email))
    const brands = new Map<string, { id: string; name: string; waiting: number; last: string }>()
    for (const l of leads) {
      if (joined.has(l.franchise_id)) continue
      const b = brands.get(l.franchise_id) ?? { id: l.franchise_id, name: l.franchise_name, waiting: 0, last: l.submitted_at }
      b.waiting++
      brands.set(l.franchise_id, b)
    }
    return NextResponse.json({
      invitesOn: settings.leadInvites,
      mailingAddressSet: !!process.env.BUSINESS_MAILING_ADDRESS?.trim(),
      brands: Array.from(brands.values()).map((b) => {
        const email = contacts.find((c) => c.franchise_id === b.id)?.email ?? FRANCHISE_DEV_EMAILS[b.id] ?? ''
        const sent = invites.filter((i) => i.franchise_id === b.id)
        return { ...b, email, optedOut: !!email && out.has(email), invites: sent.length, lastInvite: sent[0]?.sent_at ?? null }
      }).sort((a, b) => b.waiting - a.waiting),
    })
  } catch (err) {
    console.error('[admin/brands]', err)
    return NextResponse.json({ error: 'Could not load brands.' }, { status: 500 })
  }
}

/** Admin: { franchiseId, email } saves a contact address (empty removes it); { franchiseId, invite: true } sends an invitation. */
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const b = (await req.json().catch(() => ({}))) as { franchiseId?: string; email?: string; invite?: boolean }
    const listing = await getListing(String(b.franchiseId ?? ''))
    if (!listing) return NextResponse.json({ error: 'Brand not found' }, { status: 404 })
    if (b.invite) {
      if (listing.isMember) return NextResponse.json({ error: 'This brand has already joined.' }, { status: 409 })
      const waiting = await sbSelect('leads', `franchise_id=eq.${encodeURIComponent(listing.id)}&select=id&limit=1`)
      if (!waiting.length) return NextResponse.json({ error: 'No enquiry is waiting for this brand.' }, { status: 409 })
      const result = await inviteBrand(listing.id, listing.name)
      return NextResponse.json({ ok: result === 'sent', message: INVITE_TEXT[result] }, { status: result === 'sent' ? 200 : 409 })
    }
    if (b.email === '') await sbDelete('brand_contacts', `franchise_id=eq.${encodeURIComponent(listing.id)}`)
    else {
      const email = normalEmail(b.email)
      if (!email) return NextResponse.json({ error: 'That email address doesn\'t look right.' }, { status: 400 })
      await sbInsert('brand_contacts', { franchise_id: listing.id, email, updated_at: new Date().toISOString() }, true)
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/brands POST]', err)
    return NextResponse.json({ error: 'Could not save that.' }, { status: 500 })
  }
}
