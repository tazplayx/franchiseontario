import { NextRequest, NextResponse } from 'next/server'
import { isDuplicate, sbInsert, supabaseConfigured } from '@/lib/supabase-server'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, line, normalEmail } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

/** Keeps a newsletter sign-up. Says so only when it was really saved. */
export async function POST(req: NextRequest) {
  try {
    const b = (await req.json().catch(() => ({}))) as { email?: string; source?: string }
    const email = normalEmail(b.email)
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Sign-up isn\'t available right now.' }, { status: 503 })
    if (!(await allow(`news:${ipHash(req)}`, 6, 60))) return NextResponse.json({ error: 'Please wait a while before trying again.' }, { status: 429 })
    try {
      await sbInsert('newsletter_subscribers', { email, source: line(b.source, 40) || 'footer', subscribed_at: new Date().toISOString() })
    } catch (err) {
      if (!isDuplicate(err)) throw err
    }
    const key = process.env.RESEND_API_KEY
    const audience = process.env.RESEND_AUDIENCE_ID
    if (key && audience && process.env.VERCEL_ENV === 'production') {
      await fetch('https://api.resend.com/contacts', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, audience_id: audience, unsubscribed: false }),
        signal: AbortSignal.timeout(8000),
      }).catch((err) => console.error('[newsletter] Saved here, but not added to the mailing list:', err?.name))
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[newsletter]', err)
    return NextResponse.json({ error: 'We couldn\'t sign you up. Please try again.' }, { status: 500 })
  }
}
