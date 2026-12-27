import { NextRequest, NextResponse } from 'next/server'
import { isDuplicate, sbInsert, sbSelect, sbUpdate, sbUpdateReturning } from '@/lib/supabase-server'
import { buyerCookie, type BuyerRow } from '@/lib/server/buyer'
import { newId } from '@/lib/server/security'
import { checkToken, tokenEmail } from '@/lib/server/tokens'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const expired = () => NextResponse.json({ error: 'This link has expired or was already used. Ask for a new one.' }, { status: 400 })
  try {
    const { token } = (await req.json().catch(() => ({}))) as { token?: string }
    const claimed = tokenEmail(token)
    if (!claimed) return expired()
    const [buyer] = await sbSelect<BuyerRow>('buyers', `email=eq.${encodeURIComponent(claimed)}&select=*`)
    const email = checkToken('buyer', token, buyer?.last_login_at ?? '')
    if (!email) return expired()
    const now = new Date().toISOString()
    let id = buyer?.id ?? ''
    if (buyer) {
      // Only one of two presses at the same moment gets in
      const was = buyer.last_login_at ? `last_login_at=eq.${encodeURIComponent(buyer.last_login_at)}` : 'last_login_at=is.null'
      const done = await sbUpdateReturning('buyers', `id=eq.${encodeURIComponent(id)}&${was}`, { last_login_at: now })
      if (!done.length) return expired()
    } else {
      id = newId('buyer')
      try {
        await sbInsert('buyers', { id, email, last_login_at: now })
      } catch (err) {
        if (isDuplicate(err)) return expired()
        throw err
      }
    }
    // Their inbox is proven now, so enquiries sent from it belong to this account
    await sbUpdate('leads', `email=eq.${encodeURIComponent(email)}&buyer_id=is.null`, { buyer_id: id })
    const res = NextResponse.json({ ok: true })
    const c = buyerCookie(id)
    res.cookies.set(c.name, c.value, c.options)
    return res
  } catch (err) {
    console.error('[buyer/signin]', err)
    return NextResponse.json({ error: 'We couldn\'t sign you in. Please try again.' }, { status: 500 })
  }
}
