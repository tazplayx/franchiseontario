import { NextRequest, NextResponse } from 'next/server'
import { getFranchisorAccount } from '@/lib/franchisor-account'
import { sbInsert } from '@/lib/supabase-server'
import { sendNotice } from '@/lib/server/accounts'
import { allow } from '@/lib/server/rate-limit'
import { newId, text } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

/** A signed-in brand asks us to take its page down. Kept as a support ticket, so it isn't lost if the email fails. */
export async function POST(req: NextRequest) {
  try {
    const account = await getFranchisorAccount(req)
    if (!account) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 })
    const reason = text(((await req.json().catch(() => ({}))) as { reason?: string }).reason, 3000)
    if (reason.length < 20) return NextResponse.json({ error: 'Please tell us why in at least 20 characters.' }, { status: 400 })
    if (!(await allow(`removal:${account.id}`, 2, 60))) return NextResponse.json({ error: 'We already have your request. We\'ll reply by email.' }, { status: 429 })
    await sbInsert('tickets', {
      id: newId('ticket'), name: account.name, email: account.email, category: 'Listing removal',
      subject: `Remove ${account.franchise_name}`, message: reason, status: 'Open', submitted_at: new Date().toISOString(),
    })
    await sendNotice('info@franchiseontario.com', `[Removal] ${account.franchise_name}`, [`${account.name} (${account.email}) asks to remove the page of ${account.franchise_name} (${account.franchise_id}).`, `Reason: ${reason}`], undefined, account.email)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[removal-request]', err)
    return NextResponse.json({ error: 'We couldn\'t send your request. Please try again.' }, { status: 500 })
  }
}
