import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { getActiveAccount } from '@/lib/franchisor-account'
import { getStripe, PLANS, type PlanKey } from '@/lib/stripe'
import { accountSubscriptions, isLiveStatus } from '@/lib/server/billing'
import { siteUrl } from '@/lib/server/mailer'

export const dynamic = 'force-dynamic'

/**
 * Starts a plan. Who pays and for which franchise comes from the signed-in account.
 * Someone who already has a monthly plan changes that plan, so they are never billed for two.
 */
export async function POST(req: NextRequest) {
  try {
    const account = await getActiveAccount(req)
    if (!account) return NextResponse.json({ error: 'Sign in with a confirmed account to choose a plan.' }, { status: 401 })
    const { plan } = (await req.json().catch(() => ({}))) as { plan?: PlanKey }
    const config = plan && Object.prototype.hasOwnProperty.call(PLANS, plan) ? PLANS[plan] : null
    if (!plan || !config) return NextResponse.json({ error: 'Choose a plan.' }, { status: 400 })
    if (!config.priceId) return NextResponse.json({ error: 'This plan can\'t be bought right now.' }, { status: 503 })

    const stripe = getStripe()
    const mine = (await accountSubscriptions(account)).filter((s) => isLiveStatus(s.status))
    if (mine.some((s) => s.plan === plan)) return NextResponse.json({ error: `You already have ${config.name}.` }, { status: 409 })

    const current = plan === 'feature_spotlight' ? undefined : mine.find((s) => s.plan === 'premium' || s.plan === 'enterprise')
    if (current?.customer_id) {
      const sub = await stripe.subscriptions.retrieve(current.id)
      const session = await stripe.billingPortal.sessions.create({
        customer: current.customer_id,
        return_url: `${siteUrl()}/dashboard?tab=billing`,
        flow_data: {
          type: 'subscription_update_confirm',
          subscription_update_confirm: { subscription: sub.id, items: [{ id: sub.items.data[0].id, price: config.priceId, quantity: 1 }] },
          after_completion: { type: 'redirect', redirect: { return_url: `${siteUrl()}/dashboard?tab=billing&upgrade_success=true` } },
        },
      })
      return NextResponse.json({ url: session.url })
    }

    const customer = mine.find((s) => s.customer_id)?.customer_id
    const taxed = process.env.STRIPE_TAX_ENABLED === 'true'
    const metadata = {
      plan, franchiseId: account.franchise_id, franchiseName: account.franchise_name,
      contactName: account.name, contactEmail: account.email,
    }
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: config.priceId, quantity: 1 }],
      success_url: `${siteUrl()}/dashboard?tab=billing&upgrade_success=true`,
      cancel_url: `${siteUrl()}/dashboard?tab=billing&upgrade_cancelled=true`,
      ...(customer ? { customer, ...(taxed ? { customer_update: { address: 'auto' as const } } : {}) } : { customer_email: account.email }),
      billing_address_collection: 'required',
      // Switch on only after Stripe Tax is set up in Stripe, or checkout stops working
      automatic_tax: { enabled: taxed },
      metadata,
      subscription_data: { metadata },
    }
    const session = await stripe.checkout.sessions.create(params)
    return NextResponse.json({ url: session.url })
  } catch (err) {
    console.error('[checkout]', err)
    return NextResponse.json({ error: 'We couldn\'t open the payment page. Nothing was charged. Please try again.' }, { status: 500 })
  }
}
