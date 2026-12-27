import { NextRequest, NextResponse } from 'next/server'
import { sbDelete, sbSelect, sbUpdate, supabaseConfigured } from '@/lib/supabase-server'
import { activate, passwordMark, sendNotice, type AccountRow } from '@/lib/server/accounts'
import { requireAdmin } from '@/lib/server/admin'
import { isLiveStatus } from '@/lib/server/billing'
import { refreshListings } from '@/lib/server/listings'
import { siteUrl } from '@/lib/server/mailer'
import { createToken } from '@/lib/server/tokens'

export const dynamic = 'force-dynamic'

const e = encodeURIComponent
const TIERS = ['basic', 'premium', 'enterprise']

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Database not configured' }, { status: 500 })
    const [accounts, subs] = await Promise.all([
      sbSelect('accounts', 'select=id,franchise_id,franchise_name,name,email,title,tier,status,verified_at,registered_at&order=registered_at.desc'),
      sbSelect<{ franchise_id: string; plan: string; status: string }>('subscriptions', 'select=franchise_id,plan,status'),
    ])
    return NextResponse.json(accounts.map((a) => ({ ...a, paying: subs.filter((s) => s.franchise_id === a.franchise_id && isLiveStatus(s.status)).map((s) => s.plan) })))
  } catch (err) {
    console.error('[admin/accounts GET]', err)
    return NextResponse.json({ error: 'Could not load accounts' }, { status: 500 })
  }
}

/** ?id=xxx { action: 'approve' | 'suspend' | 'reset' | 'tier', tier? } */
export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const [a] = await sbSelect<AccountRow>('accounts', `id=eq.${e(req.nextUrl.searchParams.get('id') ?? '')}&select=*`)
    if (!a) return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    const { action, tier } = (await req.json().catch(() => ({}))) as { action?: string; tier?: string }
    if (action === 'approve') {
      if (a.status === 'unverified') return NextResponse.json({ error: 'They have not confirmed their email address yet' }, { status: 409 })
      await activate(a)
    } else if (action === 'suspend') {
      await sbUpdate('accounts', `id=eq.${e(a.id)}`, { status: 'pending' })
      refreshListings(a.franchise_id)
    } else if (action === 'reset') {
      const token = createToken('reset', a.email, passwordMark(a))
      const mail = await sendNotice(a.email, 'Choose a new password', [`Hi ${a.name},`, 'Use this link to choose a new password for your FranchiseOntario account. It works once, for one hour.'], { href: `${siteUrl()}/reset-password?token=${e(token)}`, label: 'Choose a new password' })
      if (!mail.sent) return NextResponse.json({ error: 'The email could not be sent' }, { status: 502 })
    } else if (action === 'tier' && TIERS.includes(tier ?? '')) {
      await sbUpdate('accounts', `id=eq.${e(a.id)}`, { tier })
      await sbUpdate('listings', `id=eq.${e(a.franchise_id)}`, { tier, is_vip: tier === 'enterprise' })
      refreshListings(a.franchise_id)
    } else return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/accounts PATCH]', err)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const [a] = await sbSelect<AccountRow>('accounts', `id=eq.${e(req.nextUrl.searchParams.get('id') ?? '')}&select=*`)
    if (!a) return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    const subs = await sbSelect<{ status: string; email: string }>('subscriptions', `franchise_id=eq.${e(a.franchise_id)}&email=eq.${e(a.email)}&select=status,email`)
    if (subs.some((s) => isLiveStatus(s.status))) return NextResponse.json({ error: 'This account is still paying. Cancel its plan in Stripe first.' }, { status: 409 })
    await sbDelete('accounts', `id=eq.${e(a.id)}`)
    refreshListings(a.franchise_id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/accounts DELETE]', err)
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}
