import { NextRequest, NextResponse } from 'next/server'
import { getFranchisorAccount } from '@/lib/franchisor-account'
import { getStripe } from '@/lib/stripe'
import { accountByEmail } from '@/lib/server/accounts'
import { accountCustomers, accountSubscriptions, isLiveStatus, saveSubscription } from '@/lib/server/billing'

export const dynamic = 'force-dynamic'

/** Re-reads the signed-in account's plans from Stripe, so a missed notice from Stripe repairs itself. */
export async function POST(req: NextRequest) {
  try {
    const account = await getFranchisorAccount(req)
    if (!account) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 })
    if (process.env.STRIPE_SECRET_KEY) {
      try {
        for (const customer of await accountCustomers(account)) {
          const subs = await getStripe().subscriptions.list({ customer, status: 'all', limit: 20 })
          for (const s of subs.data) if (s.metadata?.franchiseId === account.franchise_id) await saveSubscription(s)
        }
      } catch (err) {
        console.error('[subscription-status] Stripe could not be read, using what we have:', err)
      }
    }
    const [fresh, rows] = await Promise.all([accountByEmail(account.email), accountSubscriptions(account)])
    const live = rows.filter((r) => isLiveStatus(r.status))
    return NextResponse.json({
      tier: fresh?.tier ?? 'basic',
      plans: live.map((r) => ({ plan: r.plan, status: r.status, currentPeriodEnd: r.current_period_end })),
    })
  } catch (err) {
    console.error('[subscription-status]', err)
    return NextResponse.json({ error: 'We couldn\'t check your plan.' }, { status: 500 })
  }
}
