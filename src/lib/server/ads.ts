import { AD_SLOTS, type AdSlot } from '@/lib/ad-slots'
import { sbSelect } from '@/lib/supabase-server'
import { getSettings } from './settings'

/** How long an unpaid booking keeps its place. Stripe's shortest payment window is 30 minutes. */
export const HOLD_MINUTES = 30

/** Ad locations that are switched on, with the places left in each. */
export async function openSlots(): Promise<(AdSlot & { free: number })[]> {
  const now = Date.now()
  const e = encodeURIComponent
  const held = new Date(now - (HOLD_MINUTES + 2) * 60000).toISOString()
  const [settings, rows] = await Promise.all([
    getSettings(),
    sbSelect<{ slot_id: string }>('ad_campaigns',
      `or=(status.eq.pending_review,and(status.eq.active,end_at.gt.${e(new Date(now).toISOString())}),and(status.eq.pending_payment,created_at.gt.${e(held)}))&select=slot_id`),
  ])
  return AD_SLOTS
    .filter((s) => settings.adSlots[s.id] !== false)
    .map((s) => ({ ...s, free: Math.max(0, s.capacity - rows.filter((r) => r.slot_id === s.id).length) }))
}
