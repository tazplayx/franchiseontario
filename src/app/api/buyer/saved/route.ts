import { NextRequest, NextResponse } from 'next/server'
import { sbDelete, sbInsert, sbSelect } from '@/lib/supabase-server'
import { getBuyer } from '@/lib/server/buyer'
import { getListingCards } from '@/lib/server/listings'
import { line } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

const MAX = 200

/** { add?: string[], remove?: string[] }, by listing id. */
export async function POST(req: NextRequest) {
  try {
    const b = await getBuyer(req)
    if (!b) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 })
    const d = (await req.json().catch(() => ({}))) as { add?: unknown; remove?: unknown }
    const ids = (v: unknown) => (Array.isArray(v) ? v.map((x) => line(x, 120)).filter((x) => /^[a-z0-9-]+$/i.test(x)).slice(0, MAX) : [])
    const e = encodeURIComponent
    const remove = ids(d.remove)
    if (remove.length) await sbDelete('saved_listings', `buyer_id=eq.${e(b.id)}&franchise_id=in.(${remove.map(e).join(',')})`)
    const have = new Set((await sbSelect<{ franchise_id: string }>('saved_listings', `buyer_id=eq.${e(b.id)}&select=franchise_id`)).map((s) => s.franchise_id))
    const add = ids(d.add)
    const real = add.length ? new Set((await getListingCards()).map((f) => f.id)) : null
    for (const id of add) {
      if (!real?.has(id) || have.has(id) || have.size >= MAX) continue
      await sbInsert('saved_listings', { id: `${b.id}:${id}`, buyer_id: b.id, franchise_id: id }, true)
      have.add(id)
    }
    return NextResponse.json({ ok: true, saved: Array.from(have) })
  } catch (err) {
    console.error('[buyer/saved]', err)
    return NextResponse.json({ error: 'We couldn\'t save that.' }, { status: 500 })
  }
}
