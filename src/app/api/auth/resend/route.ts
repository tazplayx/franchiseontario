import { NextRequest, NextResponse } from 'next/server'
import { accountByEmail, sendConfirmEmail } from '@/lib/server/accounts'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, normalEmail } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

/** Sends the confirmation link again. Always answers the same, so it can't be used to find out who has an account. */
export async function POST(req: NextRequest) {
  try {
    const { email: raw } = (await req.json().catch(() => ({}))) as { email?: string }
    const email = normalEmail(raw)
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    if (!(await allow(`resend-ip:${ipHash(req)}`, 10, 60)) || !(await allow(`resend:${email}`, 4, 60))) {
      return NextResponse.json({ error: 'You\'ve asked several times. Please wait an hour, and check your junk folder.' }, { status: 429 })
    }
    const account = await accountByEmail(email)
    if (account?.status === 'unverified') await sendConfirmEmail(account)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[resend]', err)
    return NextResponse.json({ error: 'We couldn\'t send that. Please try again.' }, { status: 500 })
  }
}
