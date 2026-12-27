import { NextRequest, NextResponse } from 'next/server'
import { AD_SLOTS, formatCad, getAdSlot } from '@/lib/ad-slots'
import { getStripe } from '@/lib/stripe'
import { sbSelect, sbUpdateReturning, supabaseConfigured } from '@/lib/supabase-server'
import { sendNotice } from '@/lib/server/accounts'
import { requireAdmin } from '@/lib/server/admin'
import { siteUrl } from '@/lib/server/mailer'
import { getSettings } from '@/lib/server/settings'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

interface Campaign {
  id: string; franchise_id: string; account_email: string; slot_id: string; weeks: number; title: string; body: string
  cta_url: string; cta_label: string; amount_cents: number; status: string; stripe_session_id: string | null
  start_at: string | null; end_at: string | null; paid_at: string | null
}
const COLUMNS = 'id,franchise_id,account_email,slot_id,weeks,title,body,cta_url,cta_label,amount_cents,status,stripe_session_id,start_at,end_at,paid_at'

/** Admin: every paid ad, with totals and what is waiting for approval. */
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Database not configured' }, { status: 500 })
    const paid = 'paid_at=not.is.null&status=in.(pending_review,active,rejected)'
    const [campaigns, pictures, stats, settings] = await Promise.all([
      sbSelect<Campaign>('ad_campaigns', `${paid}&order=paid_at.desc&select=${COLUMNS}`),
      sbSelect<{ id: string }>('ad_campaigns', `${paid}&image_url=not.is.null&select=id`),
      sbSelect<{ campaign_id: string; impressions: number; clicks: number }>('ad_campaign_stats', 'select=*'),
      getSettings(),
    ])
    const now = Date.now()
    const live = campaigns.filter((c) => c.status === 'active' && c.end_at && Date.parse(c.end_at) > now)
    return NextResponse.json({
      revenueCents: campaigns.filter((c) => c.status !== 'rejected').reduce((s, c) => s + (c.amount_cents ?? 0), 0),
      liveCount: live.length,
      slots: AD_SLOTS.map((s) => ({ id: s.id, name: s.name, capacity: s.capacity, on: settings.adSlots[s.id] !== false, live: live.filter((c) => c.slot_id === s.id).length })),
      campaigns: campaigns.map(({ stripe_session_id: _hidden, ...c }) => ({
        ...c,
        hasImage: pictures.some((p) => p.id === c.id),
        impressions: stats.find((x) => x.campaign_id === c.id)?.impressions ?? 0,
        clicks: stats.find((x) => x.campaign_id === c.id)?.clicks ?? 0,
      })),
    })
  } catch (err) {
    console.error('[admin/ads]', err)
    return NextResponse.json({ error: 'Could not load advertising.' }, { status: 500 })
  }
}

/** Admin: approve an ad (its weeks start now) or turn it down (the full payment goes back).  { id, action } */
export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const { id, action } = (await req.json().catch(() => ({}))) as { id?: string; action?: string }
    if (action !== 'approve' && action !== 'reject') return NextResponse.json({ error: 'Choose approve or reject' }, { status: 400 })
    const e = encodeURIComponent
    const [ad] = await sbSelect<Campaign>('ad_campaigns', `id=eq.${e(id ?? '')}&select=${COLUMNS}`)
    if (!ad) return NextResponse.json({ error: 'Ad not found' }, { status: 404 })
    if (ad.status !== 'pending_review') return NextResponse.json({ error: 'This ad was already reviewed' }, { status: 409 })
    const where = getAdSlot(ad.slot_id)?.name ?? ad.slot_id
    const now = new Date()

    if (action === 'approve') {
      const end = new Date(now.getTime() + ad.weeks * 7 * 86400000)
      const done = await sbUpdateReturning('ad_campaigns', `id=eq.${e(ad.id)}&status=eq.pending_review`, { status: 'active', reviewed_at: now.toISOString(), start_at: now.toISOString(), end_at: end.toISOString() })
      if (done.length) await sendNotice(ad.account_email, 'Your ad is live', [`"${ad.title}" is now showing in the ${where} until ${end.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Toronto' })}.`], { href: `${siteUrl()}/dashboard?tab=ads`, label: 'See views and clicks' })
      return NextResponse.json({ ok: true })
    }

    // Give the money back first; the ad is only marked as turned down once Stripe has accepted the refund
    const session = ad.stripe_session_id ? await getStripe().checkout.sessions.retrieve(ad.stripe_session_id) : null
    const payment = typeof session?.payment_intent === 'string' ? session.payment_intent : session?.payment_intent?.id
    if (!payment) return NextResponse.json({ error: 'The payment for this ad wasn\'t found, so it can\'t be refunded here. Refund it in Stripe first.' }, { status: 409 })
    await getStripe().refunds.create({ payment_intent: payment }, { idempotencyKey: `refund-${ad.id}` })
    await sbUpdateReturning('ad_campaigns', `id=eq.${e(ad.id)}&status=eq.pending_review`, { status: 'rejected', reviewed_at: now.toISOString() })
    await sendNotice(ad.account_email, 'We can\'t run your ad', [`We couldn't approve "${ad.title}" for the ${where}. Your payment of ${formatCad(ad.amount_cents)}, with any tax, is being returned to the card you paid with.`, 'Reply through the support page if you would like to change it and try again.'], { href: `${siteUrl()}/support`, label: 'Contact support' })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/ads PATCH]', err)
    return NextResponse.json({ error: 'That didn\'t work, and nothing was changed on the site. Check the payment in Stripe before trying again.' }, { status: 500 })
  }
}
