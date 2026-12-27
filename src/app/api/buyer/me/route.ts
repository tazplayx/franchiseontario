import { NextRequest, NextResponse } from 'next/server'
import { BUDGETS } from '@/lib/lead-consent'
import { sbDelete, sbSelect, sbUpdate } from '@/lib/supabase-server'
import { BUYER_COOKIE, getBuyer } from '@/lib/server/buyer'
import { line } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

const e = encodeURIComponent
const signIn = () => NextResponse.json({ error: 'Please sign in.' }, { status: 401 })

/** The signed-in buyer's details, saved franchises and enquiries. { buyer: null } when nobody is signed in. */
export async function GET(req: NextRequest) {
  try {
    const b = await getBuyer(req)
    if (!b) return NextResponse.json({ buyer: null })
    const [saved, leads] = await Promise.all([
      sbSelect<{ franchise_id: string }>('saved_listings', `buyer_id=eq.${e(b.id)}&order=created_at.desc&select=franchise_id`),
      sbSelect<{ id: string; franchise_id: string; franchise_name: string; submitted_at: string; brand_status: string | null }>('leads', `buyer_id=eq.${e(b.id)}&order=submitted_at.desc&limit=100&select=id,franchise_id,franchise_name,submitted_at,brand_status`),
    ])
    return NextResponse.json({
      buyer: { email: b.email, name: b.name ?? '', phone: b.phone ?? '', city: b.city ?? '', investmentBudget: b.investment_budget ?? '' },
      saved: saved.map((s) => s.franchise_id),
      enquiries: leads.map((l) => ({ id: l.id, franchiseId: l.franchise_id, franchiseName: l.franchise_name, sentAt: l.submitted_at, brandJoined: l.brand_status === 'member' })),
    })
  } catch (err) {
    console.error('[buyer/me GET]', err)
    return NextResponse.json({ error: 'We couldn\'t load your account.' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const b = await getBuyer(req)
    if (!b) return signIn()
    const d = (await req.json().catch(() => ({}))) as Record<string, unknown>
    await sbUpdate('buyers', `id=eq.${e(b.id)}`, {
      name: line(d.name, 100) || null, phone: line(d.phone, 40) || null, city: line(d.city, 80) || null,
      investment_budget: BUDGETS.includes(d.investmentBudget as string) ? d.investmentBudget : null,
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[buyer/me PATCH]', err)
    return NextResponse.json({ error: 'We couldn\'t save that. Please try again.' }, { status: 500 })
  }
}

/** Deletes the account. Enquiries no brand can see yet go with it; ones already passed to a brand stay with that brand. */
export async function DELETE(req: NextRequest) {
  try {
    const b = await getBuyer(req)
    if (!b) return signIn()
    await sbDelete('leads', `buyer_id=eq.${e(b.id)}&brand_status=in.(waiting,invited)`)
    await sbUpdate('leads', `buyer_id=eq.${e(b.id)}`, { buyer_id: null })
    await sbDelete('saved_listings', `buyer_id=eq.${e(b.id)}`)
    await sbDelete('buyers', `id=eq.${e(b.id)}`)
    const res = NextResponse.json({ ok: true })
    res.cookies.set(BUYER_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 0 })
    return res
  } catch (err) {
    console.error('[buyer/me DELETE]', err)
    return NextResponse.json({ error: 'We couldn\'t delete your account. Please try again.' }, { status: 500 })
  }
}
