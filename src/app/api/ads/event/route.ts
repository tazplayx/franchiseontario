import { NextRequest, NextResponse } from 'next/server'
import { sbInsert, sbSelect, supabaseConfigured } from '@/lib/supabase-server'
import { allow } from '@/lib/server/rate-limit'
import { ipHash } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

/** Public: records a view or a click of a live ad. One visitor can't run up an advertiser's numbers. */
export async function POST(req: NextRequest) {
  try {
    if (!supabaseConfigured()) return NextResponse.json({ ok: false }, { status: 503 })
    const { campaignId, type } = (await req.json().catch(() => ({}))) as { campaignId?: string; type?: string }
    if (typeof campaignId !== 'string' || !/^ad-[a-z0-9-]{1,60}$/i.test(campaignId) || (type !== 'impression' && type !== 'click')) return NextResponse.json({ ok: false }, { status: 400 })
    const who = ipHash(req)
    if (!(await allow(`ad:${campaignId}:${type}:${who}`, type === 'click' ? 3 : 20, 60)) || !(await allow(`ad-all:${who}`, 120, 60))) return NextResponse.json({ ok: true })
    const live = await sbSelect('ad_campaigns', `id=eq.${encodeURIComponent(campaignId)}&status=eq.active&end_at=gt.${encodeURIComponent(new Date().toISOString())}&select=id`)
    if (live.length) await sbInsert('ad_events', { campaign_id: campaignId, type })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
