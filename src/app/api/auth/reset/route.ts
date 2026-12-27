import { NextRequest, NextResponse } from 'next/server'
import { hashPassword } from '@/lib/password'
import { sbUpdate } from '@/lib/supabase-server'
import { accountByEmail, MIN_PASSWORD, passwordMark, sendNotice } from '@/lib/server/accounts'
import { allow } from '@/lib/server/rate-limit'
import { ipHash } from '@/lib/server/security'
import { checkToken, tokenEmail } from '@/lib/server/tokens'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    if (!(await allow(`reset:${ipHash(req)}`, 20, 60))) return NextResponse.json({ error: 'Too many tries. Please wait an hour.' }, { status: 429 })
    const { token, password } = (await req.json().catch(() => ({}))) as { token?: string; password?: string }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > 200) {
      return NextResponse.json({ error: `Your password needs at least ${MIN_PASSWORD} characters.` }, { status: 400 })
    }
    const account = await accountByEmail(tokenEmail(token))
    if (!account || checkToken('reset', token, passwordMark(account)) !== account.email) {
      return NextResponse.json({ error: 'This link has expired or was already used. Ask for a new one.' }, { status: 400 })
    }
    // Sessions opened before this moment stop working
    await sbUpdate('accounts', `id=eq.${encodeURIComponent(account.id)}`, { password_hash: hashPassword(password), password_changed_at: new Date().toISOString() })
    await sendNotice(account.email, 'Your password was changed', [`Hi ${account.name},`, 'The password of your FranchiseOntario account was just changed. If that wasn\'t you, reset it again and contact us through the support page.'])
    return NextResponse.json({ ok: true, email: account.email })
  } catch (err) {
    console.error('[reset]', err)
    return NextResponse.json({ error: 'We couldn\'t change your password. Please try again.' }, { status: 500 })
  }
}
