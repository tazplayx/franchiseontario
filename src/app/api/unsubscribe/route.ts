import { NextRequest, NextResponse } from 'next/server'
import { sbInsert } from '@/lib/supabase-server'
import { checkToken } from '@/lib/server/tokens'

export const dynamic = 'force-dynamic'

/** Stops invitations. Also answers the one-click button that mail apps show, which posts here directly. */
export async function POST(req: NextRequest) {
  try {
    const email = checkToken('unsubscribe', req.nextUrl.searchParams.get('token'))
    if (!email) return NextResponse.json({ error: 'This link is not valid.' }, { status: 400 })
    await sbInsert('email_suppressions', { email, reason: 'unsubscribed' }, true)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[unsubscribe]', err)
    return NextResponse.json({ error: 'We couldn\'t save that. Please try again.' }, { status: 500 })
  }
}
