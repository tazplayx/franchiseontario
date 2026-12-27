import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { getAdSlot, formatCad } from '@/lib/ad-slots'
import { getStripe, PLANS } from '@/lib/stripe'
import { isDuplicate, sbDelete, sbInsert, sbSelect, sbUpdate, sbUpdateReturning } from '@/lib/supabase-server'
import { sendNotice, tellAdmin } from '@/lib/server/accounts'
import { periodEnd, saveSubscription, type SubscriptionRow } from '@/lib/server/billing'
import { siteUrl } from '@/lib/server/mailer'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const e = encodeURIComponent
const billing = () => ({ href: `${siteUrl()}/dashboard?tab=billing`, label: 'Open billing' })
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Toronto' }) : '')
const dollars = (cents: number, currency: string) => `$${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`
const planName = (plan: string | null) => (plan && plan in PLANS ? PLANS[plan as keyof typeof PLANS].name : 'your plan')
const idOf = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : v?.id ?? '')

/** Always the state Stripe holds now: its notices can arrive late or in the wrong order. */
async function refresh(subscriptionId: string): Promise<{ sub: Stripe.Subscription; row: SubscriptionRow }> {
  const sub = await getStripe().subscriptions.retrieve(subscriptionId)
  return { sub, row: await saveSubscription(sub) }
}

function invoiceSubscription(invoice: Stripe.Invoice): string {
  return idOf(invoice.parent?.subscription_details?.subscription)
}

async function paidCheckout(session: Stripe.Checkout.Session) {
  const md = session.metadata ?? {}

  if (md.kind === 'ad_campaign') {
    if (session.payment_status !== 'paid' || !md.campaignId) return
    // Paid ads wait for a look before they show; their weeks start when they are approved
    const [ad] = await sbUpdateReturning<{ title: string; slot_id: string; amount_cents: number }>('ad_campaigns',
      `id=eq.${e(md.campaignId)}&status=in.(pending_payment,cancelled)`, { status: 'pending_review', paid_at: new Date().toISOString(), stripe_session_id: session.id })
    if (!ad) return
    await tellAdmin('An ad is waiting for your approval', [`"${ad.title}" for ${getAdSlot(ad.slot_id)?.name ?? ad.slot_id}, ${formatCad(ad.amount_cents)} paid.`], '/admin/ads')
    return
  }

  if (md.kind === 'lead_unlock') {
    if (session.payment_status !== 'paid' || !md.leadId) return
    const opened = await sbUpdateReturning('leads', `id=eq.${e(md.leadId)}&unlocked_at=is.null`, { unlocked_at: new Date().toISOString(), unlocked_by: md.email ?? '' })
    if (!opened.length) await tellAdmin('A lead was paid for twice', [`${md.email ?? 'An account'} paid for an enquiry that was already open or was deleted. Consider refunding the second payment in Stripe.`], '/admin/leads')
    return
  }

  if (session.mode !== 'subscription' || !session.subscription) return
  const { sub, row } = await refresh(idOf(session.subscription))
  const price = sub.items.data[0]?.price
  const each = price?.recurring?.interval ?? 'month'
  const to = row.email || session.customer_details?.email || ''
  if (to) {
    await sendNotice(to, `${planName(row.plan)} is on`,
      [`${md.franchiseName ?? 'Your franchise'} now has ${planName(row.plan)}.`,
        `${dollars(session.amount_total ?? price?.unit_amount ?? 0, session.currency ?? 'cad')} was charged today. It renews every ${each}${row.current_period_end ? `, next on ${day(row.current_period_end)}` : ''}, until you cancel in your dashboard.`],
      billing())
  }
}

async function handle(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      return paidCheckout(event.data.object)

    case 'checkout.session.expired': {
      const md = event.data.object.metadata ?? {}
      if (md.kind === 'ad_campaign' && md.campaignId) await sbUpdate('ad_campaigns', `id=eq.${e(md.campaignId)}&status=eq.pending_payment`, { status: 'cancelled' })
      return
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      await refresh(event.data.object.id)
      return

    case 'customer.subscription.deleted': {
      const { sub, row } = await refresh(event.data.object.id)
      if (row.email) {
        await sendNotice(row.email, `${planName(row.plan)} has ended`,
          [`${sub.metadata?.franchiseName || 'Your franchise'} no longer has ${planName(row.plan)}. Your page stays in the directory, and you can start again any time.`], billing())
      }
      return
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object
      const subId = invoiceSubscription(invoice)
      if (!subId) return
      const { row } = await refresh(subId)
      const to = row.email || invoice.customer_email
      if (to && row.status === 'past_due') {
        await sendNotice(to, 'Your payment did not go through',
          [`We couldn't charge ${dollars(invoice.amount_due, invoice.currency)} for ${planName(row.plan)}.`, 'Your plan stays on while we try again. Update your card to keep it.'], billing())
      }
      return
    }

    case 'invoice.paid': {
      const invoice = event.data.object
      const subId = invoiceSubscription(invoice)
      if (!subId) return
      const { sub, row } = await refresh(subId)
      if (invoice.billing_reason === 'subscription_create' || !invoice.amount_paid) return // the first payment has its own email
      const to = row.email || invoice.customer_email
      const next = day(periodEnd(sub))
      if (to) {
        await sendNotice(to, `Receipt for ${planName(row.plan)}`,
          [`${dollars(invoice.amount_paid, invoice.currency)} was charged for ${planName(row.plan)}.${next ? ` The next payment is on ${next}.` : ''}`],
          invoice.hosted_invoice_url ? { href: invoice.hosted_invoice_url, label: 'See the invoice' } : billing())
      }
      return
    }
  }
}

export async function POST(req: NextRequest) {
  const body = await req.text() // the signature covers the raw text
  const sig = req.headers.get('stripe-signature')
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!sig || !secret) return NextResponse.json({ error: 'Not a signed Stripe message' }, { status: 400 })

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(body, sig, secret)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const id = e(event.id)
  try {
    try {
      await sbInsert('stripe_events', { id: event.id, type: event.type })
    } catch (err) {
      if (!isDuplicate(err)) throw err
      const [seen] = await sbSelect<{ done_at: string | null; received_at: string }>('stripe_events', `id=eq.${id}&select=done_at,received_at`)
      if (seen?.done_at) return NextResponse.json({ received: true, repeat: true })
      // Being handled right now by another copy of this message, or left over from one that was cut off
      if (seen && Date.now() - Date.parse(seen.received_at) < 90_000) return NextResponse.json({ error: 'Already in progress' }, { status: 409 })
    }
    await handle(event)
    await sbUpdate('stripe_events', `id=eq.${id}`, { done_at: new Date().toISOString() })
    return NextResponse.json({ received: true })
  } catch (err) {
    console.error(`[webhook] ${event.type} failed:`, err)
    // Forget it, so Stripe's next try is handled from the start
    await sbDelete('stripe_events', `id=eq.${id}&done_at=is.null`).catch(() => {})
    return NextResponse.json({ error: 'Could not be handled, please send again' }, { status: 500 })
  }
}
