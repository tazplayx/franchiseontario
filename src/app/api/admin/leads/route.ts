import { NextRequest, NextResponse } from 'next/server'
import { sbDelete, sbSelect, sbUpdate, supabaseConfigured } from '@/lib/supabase-server'
import { requireAdmin } from '@/lib/server/admin'

export const dynamic = 'force-dynamic'

const STATUSES = ['new', 'contacted', 'qualified', 'meeting_scheduled', 'proposal_sent', 'closed_won', 'closed_lost']

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Database not configured' }, { status: 500 })
    const rows = await sbSelect<Record<string, unknown>>('leads', 'select=*&order=submitted_at.desc')
    return NextResponse.json(rows.map((r) => ({
      id: r.id, franchiseId: r.franchise_id, franchiseName: r.franchise_name, name: r.name, email: r.email,
      phone: r.phone ?? '', city: r.city ?? '', investmentBudget: r.investment_budget, timeline: r.timeline ?? '', message: r.message ?? '',
      status: r.status ?? 'new', read: r.read ?? false, submittedAt: r.submitted_at,
      brandStatus: r.brand_status ?? '', brandNotifiedAt: r.brand_notified_at ?? null, unlockedAt: r.unlocked_at ?? null,
    })))
  } catch (err) {
    console.error('[admin/leads GET]', err)
    return NextResponse.json({ error: 'Failed to fetch leads' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const id = req.nextUrl.searchParams.get('id')
    const { status } = (await req.json().catch(() => ({}))) as { status?: string }
    if (!id || !status || !STATUSES.includes(status)) return NextResponse.json({ error: 'Missing id or status' }, { status: 400 })
    await sbUpdate('leads', `id=eq.${encodeURIComponent(id)}`, { status })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/leads PATCH]', err)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
    await sbDelete('leads', `id=eq.${encodeURIComponent(id)}`)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/leads DELETE]', err)
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}
