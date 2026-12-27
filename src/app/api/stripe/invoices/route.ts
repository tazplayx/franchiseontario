import { NextRequest, NextResponse } from 'next/server'
import { getFranchisorAccount } from '@/lib/franchisor-account'
import { getStripe } from '@/lib/stripe'
import { accountCustomers } from '@/lib/server/billing'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const account = await getFranchisorAccount(req)
    if (!account) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 })
    const lists = await Promise.all((await accountCustomers(account)).slice(0, 5).map((customer) => getStripe().invoices.list({ customer, limit: 24 })))
    const invoices = lists.flatMap((l) => l.data).sort((a, b) => b.created - a.created).slice(0, 24).map((i) => ({
      id: i.id, number: i.number, created: i.created, amount_paid: i.amount_paid, currency: i.currency, status: i.status,
      hosted_invoice_url: i.hosted_invoice_url, invoice_pdf: i.invoice_pdf, period_start: i.period_start, period_end: i.period_end,
    }))
    return NextResponse.json({ invoices })
  } catch (err) {
    console.error('[invoices]', err)
    return NextResponse.json({ error: 'We couldn\'t load your invoices.' }, { status: 500 })
  }
}
