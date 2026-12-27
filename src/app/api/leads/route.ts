import { NextRequest, NextResponse } from 'next/server'
import { sbInsert, sbSelect, sbUpdate, supabaseConfigured } from '@/lib/supabase-server'
import { includesLeadAccess } from '@/lib/franchisor-account'
import { BUDGETS, TIMELINES, consentText } from '@/lib/lead-consent'
import { getBuyer } from '@/lib/server/buyer'
import { INVITE_TEXT, inviteBrand } from '@/lib/server/invites'
import { adminLeadEmail, buyerReceiptEmail, memberLeadEmail, type LeadDetails } from '@/lib/server/lead-emails'
import { getListing } from '@/lib/server/listings'
import { adminEmail, sendMail } from '@/lib/server/mailer'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, line, newId, normalEmail, text } from '@/lib/server/security'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

/**
 * A buyer asks about a brand.
 * The server decides who the brand is and who gets told; the browser only says which listing.
 * The enquiry is saved before any email goes out, and the reply says what really happened.
 */
export async function POST(req: NextRequest) {
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status })
  try {
    if (!supabaseConfigured()) return fail('We can\'t take enquiries right now. Please try again later.', 503)
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!b) return fail('Please fill in the form again.', 400)

    // Filled in only by bots: people never see this field
    if (line(b.fo_check)) return fail('We couldn\'t send that. Please reload the page and try again.', 400)

    const name = line(b.name, 100)
    const email = normalEmail(b.email)
    const phone = line(b.phone, 40)
    if (!name) return fail('Please enter your name.', 400)
    if (!email) return fail('Please enter a valid email address.', 400)
    if (b.consent !== true) return fail('Please tick the box to agree to share your details.', 400)

    const listing = await getListing(line(b.franchiseId, 120))
    if (!listing) return fail('This listing is no longer available.', 404)

    const ip = ipHash(req)
    if (!(await allow(`lead-ip:${ip}`, 8, 60)) || !(await allow(`lead-email:${email}`, 12, 24 * 60))) {
      return fail('You\'ve sent several enquiries in a short time. Please wait a while before sending more.', 429)
    }

    const id64 = encodeURIComponent
    const dayAgo = new Date(Date.now() - 86400000).toISOString()
    const [repeat, owners] = await Promise.all([
      sbSelect('leads', `franchise_id=eq.${id64(listing.id)}&email=eq.${id64(email)}&submitted_at=gt.${id64(dayAgo)}&select=id&limit=1`),
      // Read fresh, not from the cached listing: who gets the enquiry must never be out of date
      sbSelect<{ email: string; tier: string }>('accounts', `franchise_id=eq.${id64(listing.id)}&status=eq.active&select=email,tier`),
    ])
    const isMember = owners.length > 0
    if (repeat.length) return NextResponse.json({ ok: true, repeat: true, isMember })

    const buyer = await getBuyer(req)
    const lead: LeadDetails = {
      id: newId('lead'),
      franchiseId: listing.id,
      franchiseName: listing.name,
      name, email, phone,
      city: line(b.city, 80),
      investmentBudget: BUDGETS.includes(b.investmentBudget as string) ? (b.investmentBudget as string) : 'Not sure yet',
      timeline: TIMELINES.includes(b.timeline as string) ? (b.timeline as string) : '',
      message: text(b.message, 2000),
    }
    const now = new Date().toISOString()
    await sbInsert('leads', {
      id: lead.id,
      franchise_id: lead.franchiseId,
      franchise_name: lead.franchiseName,
      name, email,
      phone: phone || null,
      city: lead.city || null,
      investment_budget: lead.investmentBudget,
      timeline: lead.timeline || null,
      message: lead.message || null,
      status: 'new',
      read: false,
      submitted_at: now,
      consent_at: now,
      consent_text: consentText(listing.name, isMember),
      buyer_id: buyer && buyer.email === email ? buyer.id : null,
      brand_status: isMember ? 'member' : 'waiting',
      ip_hash: ip,
    })

    // From here on the enquiry is safe, so an email problem is logged and never shown as a failure to send
    let outcome = ''
    try {
      let told = false
      if (isMember) {
        const results = await Promise.all(owners.map((o) => {
          const included = includesLeadAccess(o.tier)
          return sendMail({ to: o.email, ...memberLeadEmail(lead, included), ...(included ? { replyTo: email } : {}) })
        }))
        told = results.some((r) => r.sent)
        outcome = told ? 'The brand has an account and was told about this enquiry.' : 'The brand has an account, but the email to it could not be sent. The enquiry is in its dashboard.'
      } else {
        const result = await inviteBrand(lead.franchiseId, lead.franchiseName)
        told = result === 'sent'
        outcome = INVITE_TEXT[result]
      }
      if (told) await sbUpdate('leads', `id=eq.${id64(lead.id)}`, { brand_notified_at: new Date().toISOString(), ...(isMember ? {} : { brand_status: 'invited' }) })
      await Promise.all([
        sendMail({ to: email, ...buyerReceiptEmail(lead, isMember) }),
        adminEmail() ? sendMail({ to: adminEmail(), replyTo: email, ...adminLeadEmail(lead, outcome) }) : null,
      ])
    } catch (err) {
      console.error('[leads] Saved, but an email step failed:', err)
    }
    return NextResponse.json({ ok: true, isMember })
  } catch (err) {
    console.error('[leads]', err)
    return fail('We couldn\'t send your enquiry. Nothing was saved, so please try again.', 500)
  }
}
