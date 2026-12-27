import { NextRequest, NextResponse } from 'next/server'
import { accountByEmail, passwordMark, sendNotice } from '@/lib/server/accounts'
import { siteUrl } from '@/lib/server/mailer'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, normalEmail } from '@/lib/server/security'
import { createToken } from '@/lib/server/tokens'

export const dynamic = 'force-dynamic'

/** Emails a password link. Always answers the same, so it can't be used to find out who has an account. */
export async function POST(req: NextRequest) {
  try {
    const { email: raw } = (await req.json().catch(() => ({}))) as { email?: string }
    const email = normalEmail(raw)
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    if (!(await allow(`forgot-ip:${ipHash(req)}`, 10, 60)) || !(await allow(`forgot:${email}`, 4, 60))) {
      return NextResponse.json({ error: 'You\'ve asked several times. Please wait an hour, and check your junk folder.' }, { status: 429 })
    }
    const account = await accountByEmail(email)
    if (account) {
      const token = createToken('reset', email, passwordMark(account))
      await sendNotice(email, 'Choose a new password',
        [`Hi ${account.name},`, 'Use this link to choose a new password for your FranchiseOntario account. It works once, for one hour.', 'If you did not ask for this, ignore this email. Your password stays the same.'],
        { href: `${siteUrl()}/reset-password?token=${encodeURIComponent(token)}`, label: 'Choose a new password' })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[forgot]', err)
    return NextResponse.json({ error: 'We couldn\'t send that. Please try again.' }, { status: 500 })
  }
}
