import { NextRequest, NextResponse } from 'next/server'
import { sbInsert, sbSelect, sbUpdate, supabaseConfigured } from '@/lib/supabase-server'
import { sendNotice } from '@/lib/server/accounts'
import { requireAdmin } from '@/lib/server/admin'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, line, newId, normalEmail, text } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

// POST: anyone, submit a support ticket
export async function POST(req: NextRequest) {
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Support is temporarily unavailable.' }, { status: 503 })
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const name = line(b.name, 100)
    const email = normalEmail(b.email)
    const subject = line(b.subject, 160)
    if (!name || !email || !subject) return NextResponse.json({ error: 'Please fill in your name, email and subject.' }, { status: 400 })
    if (!(await allow(`ticket:${ipHash(req)}`, 6, 60))) return NextResponse.json({ error: 'You\'ve sent several messages. Please wait an hour.' }, { status: 429 })
    const category = line(b.category, 60) || 'General question'
    const message = text(b.message, 5000)
    await sbInsert('tickets', {
      id: newId('ticket'), name, email, category, subject, message, status: 'Open', submitted_at: new Date().toISOString(),
    })
    await sendNotice('info@franchiseontario.com', `[${category}] ${subject}`, [`${name} (${email}) wrote:`, message]).catch(() => {}) // it's in the ticket list either way
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[tickets POST]', err)
    return NextResponse.json({ error: 'We couldn\'t send that. Please try again.' }, { status: 500 })
  }
}

// GET: admin, list tickets
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    if (!supabaseConfigured()) return NextResponse.json([])
    return NextResponse.json(await sbSelect('tickets', 'order=submitted_at.desc'))
  } catch (err) {
    console.error('[tickets GET]', err)
    return NextResponse.json({ error: 'Failed to fetch tickets' }, { status: 500 })
  }
}

// PATCH: admin, set status  ?id=xxx { status: 'Open'|'Resolved' }
export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const id = req.nextUrl.searchParams.get('id')
    const { status } = (await req.json().catch(() => ({}))) as { status?: string }
    if (!id || (status !== 'Open' && status !== 'Resolved')) return NextResponse.json({ error: 'Missing id or status' }, { status: 400 })
    await sbUpdate('tickets', `id=eq.${encodeURIComponent(id)}`, { status })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[tickets PATCH]', err)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}
