import { NextRequest, NextResponse } from 'next/server'
import { getFranchisorAccount } from '@/lib/franchisor-account'
import { getStripe } from '@/lib/stripe'
import { accountCustomers } from '@/lib/server/billing'
import { siteUrl } from '@/lib/server/mailer'

export const dynamic = 'force-dynamic'

/** Opens Stripe's own page for cards, invoices and cancelling, for the signed-in account only. */
export async function POST(req: NextRequest) {
  try {
    const account = await getFranchisorAccount(req)
    if (!account) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 })
    const [customer] = await accountCustomers(account)
    if (!customer) return NextResponse.json({ error: 'There\'s no plan on this account yet.' }, { status: 404 })
    const session = await getStripe().billingPortal.sessions.create({ customer, return_url: `${siteUrl()}/dashboard?tab=billing` })
    return NextResponse.json({ url: session.url })
  } catch (err) {
    console.error('[portal]', err)
    return NextResponse.json({ error: 'We couldn\'t open the billing page. Please try again.' }, { status: 500 })
  }
}
