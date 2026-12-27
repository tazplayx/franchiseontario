import { NextRequest, NextResponse } from 'next/server'
import { sendNotice } from '@/lib/server/accounts'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, line, normalEmail, text } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const name = line(b.name, 100)
    const email = normalEmail(b.email)
    const message = text(b.message, 5000)
    if (!name || !email || !message) return NextResponse.json({ error: 'Please fill in your name, email and message.' }, { status: 400 })
    if (!(await allow(`contact:${ipHash(req)}`, 6, 60))) return NextResponse.json({ error: 'You\'ve sent several messages. Please wait an hour.' }, { status: 429 })
    const subject = line(b.subject, 120) || 'General question'
    const result = await sendNotice('info@franchiseontario.com', `[Contact] ${subject}, from ${name}`, [`From: ${name} (${email})`, ...message.split('\n').filter((l) => l.trim())], undefined, email)
    if (!result.sent) return NextResponse.json({ error: 'We couldn\'t send your message. Please try again later.' }, { status: 502 })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[contact]', err)
    return NextResponse.json({ error: 'We couldn\'t send your message. Please try again.' }, { status: 500 })
  }
}
