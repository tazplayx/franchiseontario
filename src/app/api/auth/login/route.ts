import { NextRequest, NextResponse } from 'next/server'
import { supabaseConfigured } from '@/lib/supabase-server'
import { hashPassword, verifyPassword } from '@/lib/password'
import { getFranchisorAccount } from '@/lib/franchisor-account'
import { accountByEmail, publicSession, signIn } from '@/lib/server/accounts'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, normalEmail } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

let decoy = ''

export async function POST(req: NextRequest) {
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Signing in isn\'t available right now.' }, { status: 503 })
    const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string }
    const email = normalEmail(body.email)
    const password = typeof body.password === 'string' ? body.password : ''
    if (!email || !password || password.length > 200) return NextResponse.json({ error: 'Enter your email and password.' }, { status: 400 })
    if (!(await allow(`login-ip:${ipHash(req)}`, 30, 15)) || !(await allow(`login:${email}`, 10, 15))) {
      return NextResponse.json({ error: 'Too many tries. Please wait 15 minutes, or reset your password.' }, { status: 429 })
    }
    const account = await accountByEmail(email)
    // The same amount of work either way, so the answer's speed doesn't show whether the account exists
    const ok = verifyPassword(password, account?.password_hash ?? (decoy ||= hashPassword('no-such-account')))
    if (!account || !ok) return NextResponse.json({ error: 'That email and password don\'t match.' }, { status: 401 })
    if (account.status === 'unverified') {
      return NextResponse.json({ error: 'Please confirm your email address first. We sent you a link.', unverified: true }, { status: 403 })
    }
    const res = NextResponse.json({ ok: true, session: publicSession(account) })
    if (!(await signIn(res, account.email))) return NextResponse.json({ error: 'Signing in isn\'t available right now.' }, { status: 503 })
    return res
  } catch (err) {
    console.error('[login]', err)
    return NextResponse.json({ error: 'We couldn\'t sign you in. Please try again.' }, { status: 500 })
  }
}

/** Who is signed in, straight from the database. */
export async function GET(req: NextRequest) {
  try {
    const account = await getFranchisorAccount(req)
    return NextResponse.json({ session: account ? publicSession(account) : null })
  } catch (err) {
    console.error('[login GET]', err)
    return NextResponse.json({ error: 'We couldn\'t load your account.' }, { status: 500 })
  }
}
