/**
 * What a franchise has paid for. The `subscriptions` table mirrors Stripe, and the plan shown on the
 * site is always worked out from that table, never from what a browser says.
 */
import type Stripe from 'stripe'
import { getStripe, PLANS, type PlanKey } from '@/lib/stripe'
import { sbInsert, sbSelect, sbUpdate } from '@/lib/supabase-server'
import type { AccountRow } from './accounts'
import { refreshListings } from './listings'

export interface SubscriptionRow {
  id: string
  customer_id: string | null
  email: string | null
  franchise_id: string | null
  plan: string | null
  status: string | null
  current_period_end: string | null
}

/** A failed payment keeps the plan while Stripe retries the card; it ends when Stripe gives up. */
const KEEPS_PLAN = ['active', 'trialing', 'past_due']
export const isLiveStatus = (s: string | null) => KEEPS_PLAN.includes(s ?? '')

/** The plan by its Stripe price. The label is only a fallback, because it isn't updated when a plan is changed. */
export function planOf(sub: Stripe.Subscription): PlanKey | '' {
  const prices = sub.items.data.map((i) => i.price.id)
  for (const key of ['enterprise', 'premium', 'feature_spotlight'] as const) {
    if (PLANS[key].priceId && prices.includes(PLANS[key].priceId)) return key
  }
  const label = (sub.metadata?.plan ?? '').toLowerCase()
  return label in PLANS ? (label as PlanKey) : ''
}

export function periodEnd(sub: Stripe.Subscription): string | null {
  const end = sub.items.data[0]?.current_period_end
  return end ? new Date(end * 1000).toISOString() : null
}

export async function saveSubscription(sub: Stripe.Subscription): Promise<SubscriptionRow> {
  const [known] = await sbSelect<SubscriptionRow>('subscriptions', `id=eq.${encodeURIComponent(sub.id)}&select=*`)
  const row: SubscriptionRow = {
    id: sub.id,
    customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer?.id ?? null,
    email: (sub.metadata?.contactEmail || known?.email || '').toLowerCase(),
    franchise_id: sub.metadata?.franchiseId || known?.franchise_id || '',
    plan: planOf(sub),
    status: sub.status,
    current_period_end: periodEnd(sub),
  }
  await sbInsert('subscriptions', { ...row, updated_at: new Date().toISOString() }, true)
  await syncFranchise(row.franchise_id ?? '', row.email ?? '')
  return row
}

/** Applies the best plan among everything the franchise pays for. */
export async function syncFranchise(franchiseId: string, email = ''): Promise<void> {
  let id = franchiseId
  if (!id && email) id = (await sbSelect<{ franchise_id: string }>('accounts', `email=eq.${encodeURIComponent(email)}&select=franchise_id`))[0]?.franchise_id ?? ''
  if (!id) return
  const e = encodeURIComponent
  const rows = await sbSelect<SubscriptionRow>('subscriptions', franchiseId ? `franchise_id=eq.${e(id)}&select=*` : `email=eq.${e(email)}&select=*`)
  const live = new Set(rows.filter((r) => isLiveStatus(r.status)).map((r) => r.plan))
  const tier = live.has('enterprise') ? 'enterprise' : live.has('premium') ? 'premium' : 'basic'
  const plan = tier[0].toUpperCase() + tier.slice(1)
  await sbUpdate('accounts', `franchise_id=eq.${e(id)}`, { tier })
  await sbUpdate('listings', `id=eq.${e(id)}`, {
    tier, plan, is_vip: tier === 'enterprise', is_featured: tier === 'enterprise', spotlight: live.has('feature_spotlight'), updated_at: new Date().toISOString(),
  })
  refreshListings(id)
}

/** This account's own subscriptions, newest state from the database. */
export function accountSubscriptions(a: AccountRow): Promise<SubscriptionRow[]> {
  const e = encodeURIComponent
  return sbSelect<SubscriptionRow>('subscriptions', `franchise_id=eq.${e(a.franchise_id)}&email=eq.${e(a.email)}&order=updated_at.desc&select=*`)
}

/** The Stripe customers that belong to this account and franchise, never just "same email address". */
export async function accountCustomers(a: AccountRow): Promise<string[]> {
  const known = (await accountSubscriptions(a)).map((r) => r.customer_id).filter((c): c is string => !!c)
  if (known.length) return Array.from(new Set(known))
  const stripe = getStripe()
  const found: string[] = []
  for (const c of (await stripe.customers.list({ email: a.email, limit: 10 })).data) {
    const subs = await stripe.subscriptions.list({ customer: c.id, status: 'all', limit: 20 })
    if (subs.data.some((s) => s.metadata?.franchiseId === a.franchise_id)) found.push(c.id)
  }
  return found
}
