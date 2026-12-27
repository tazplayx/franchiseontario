import { NextRequest, NextResponse } from 'next/server'
import { sbSelect } from '@/lib/supabase-server'
import { sendNotice } from '@/lib/server/accounts'
import { siteUrl } from '@/lib/server/mailer'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, normalEmail } from '@/lib/server/security'
import { createToken } from '@/lib/server/tokens'
import type { BuyerRow } from '@/lib/server/buyer'

export const dynamic = 'force-dynamic'

/** Emails a buyer a link to sign in. The account is made the first time a link is used. */
export async function POST(req: NextRequest) {
  try {
    const email = normalEmail(((await req.json().catch(() => ({}))) as { email?: string }).email)
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    if (!(await allow(`buyer-ip:${ipHash(req)}`, 10, 60)) || !(await allow(`buyer:${email}`, 4, 60))) {
      return NextResponse.json({ error: 'You\'ve asked several times. Please wait an hour, and check your junk folder.' }, { status: 429 })
    }
    const [buyer] = await sbSelect<BuyerRow>('buyers', `email=eq.${encodeURIComponent(email)}&select=last_login_at`)
    const token = createToken('buyer', email, buyer?.last_login_at ?? '')
    const mail = await sendNotice(email, 'Your sign-in link',
      ['Use this link to see your saved franchises and enquiries. It works once, for 30 minutes.', 'If you did not ask for it, ignore this email.'],
      { href: `${siteUrl()}/account?token=${encodeURIComponent(token)}`, label: 'Sign in' })
    if (!mail.sent) return NextResponse.json({ error: 'We couldn\'t send the email. Please try again later.' }, { status: 502 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[buyer/link]', err)
    return NextResponse.json({ error: 'We couldn\'t send the email. Please try again.' }, { status: 500 })
  }
}
