import { revalidateTag } from 'next/cache'
import { sbInsert, sbSelect, sbSelectPublic, supabaseConfigured } from '@/lib/supabase-server'
import { AD_SLOTS } from '@/lib/ad-slots'

export interface SiteSettings {
  /** Email brands that have not joined when someone enquires about them. Off until the owner turns it on. */
  leadInvites: boolean
  /** Ad locations that are switched on. */
  adSlots: Record<string, boolean>
}

const DEFAULTS: SiteSettings = {
  leadInvites: false,
  adSlots: Object.fromEntries(AD_SLOTS.map((s) => [s.id, true])),
}

export async function getSettings(): Promise<SiteSettings> {
  if (!supabaseConfigured()) return DEFAULTS
  try {
    const rows = await sbSelect<{ key: string; value: unknown }>('site_settings', 'select=key,value')
    const get = (k: string) => rows.find((r) => r.key === k)?.value
    return {
      leadInvites: get('lead_invites') === true,
      adSlots: { ...DEFAULTS.adSlots, ...((get('ad_slots') as Record<string, boolean> | undefined) ?? {}) },
    }
  } catch (err) {
    console.error('[settings]', err)
    return DEFAULTS
  }
}

export async function saveSetting(key: 'lead_invites' | 'ad_slots', value: unknown): Promise<void> {
  await sbInsert('site_settings', { key, value, updated_at: new Date().toISOString() }, true)
  revalidateTag('settings')
}

/** Which ad locations are on, for public pages. Kept for a few minutes, and refreshed as soon as the owner flips a switch. */
export async function getPublicAdSlots(): Promise<Record<string, boolean>> {
  try {
    const [row] = await sbSelectPublic<{ value: Record<string, boolean> }>('site_settings', 'key=eq.ad_slots&select=value', 'settings')
    return { ...DEFAULTS.adSlots, ...(row?.value ?? {}) }
  } catch {
    return DEFAULTS.adSlots
  }
}
