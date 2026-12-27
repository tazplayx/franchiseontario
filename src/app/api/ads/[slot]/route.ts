import { NextResponse } from 'next/server'
import { sbSelect, supabaseConfigured } from '@/lib/supabase-server'
import { getAdSlot } from '@/lib/ad-slots'
import { getSettings } from '@/lib/server/settings'

export const dynamic = 'force-dynamic'

/** Public: approved, paid and in-date ads for one location. Empty when none are booked or it is switched off. */
export async function GET(_req: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params
  if (!getAdSlot(slot) || !supabaseConfigured()) return NextResponse.json([])
  try {
    if ((await getSettings()).adSlots[slot] === false) return NextResponse.json([])
    const now = encodeURIComponent(new Date().toISOString())
    const live = `slot_id=eq.${encodeURIComponent(slot)}&status=eq.active&start_at=lte.${now}&end_at=gt.${now}`
    const [rows, pictures] = await Promise.all([
      sbSelect<{ id: string; title: string; body: string; cta_url: string; cta_label: string }>('ad_campaigns', `${live}&select=id,title,body,cta_url,cta_label`),
      sbSelect<{ id: string }>('ad_campaigns', `${live}&image_url=not.is.null&select=id`),
    ])
    return NextResponse.json(rows.map((r) => ({
      id: r.id, title: r.title, body: r.body, ctaUrl: r.cta_url, ctaLabel: r.cta_label,
      imageUrl: pictures.some((p) => p.id === r.id) ? `/api/ads/image/${encodeURIComponent(r.id)}` : undefined,
    })), { headers: { 'Cache-Control': 'public, s-maxage=60' } })
  } catch (err) {
    console.error('[ads]', err)
    return NextResponse.json([])
  }
}
