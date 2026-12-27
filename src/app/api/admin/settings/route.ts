import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { AD_SLOTS } from '@/lib/ad-slots'
import { requireAdmin } from '@/lib/server/admin'
import { getSettings, saveSetting } from '@/lib/server/settings'

export const dynamic = 'force-dynamic'

/** Admin: { leadInvites?: boolean, adSlot?: { id, on } } */
export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const b = (await req.json().catch(() => ({}))) as { leadInvites?: boolean; adSlot?: { id?: string; on?: boolean } }
    if (typeof b.leadInvites === 'boolean') {
      if (b.leadInvites && !process.env.BUSINESS_MAILING_ADDRESS?.trim()) {
        return NextResponse.json({ error: 'Set the site\'s mailing address (BUSINESS_MAILING_ADDRESS) in Vercel first. Canada\'s anti-spam law requires it in these emails.' }, { status: 409 })
      }
      await saveSetting('lead_invites', b.leadInvites)
    }
    if (b.adSlot && AD_SLOTS.some((s) => s.id === b.adSlot!.id) && typeof b.adSlot.on === 'boolean') {
      await saveSetting('ad_slots', { ...(await getSettings()).adSlots, [b.adSlot.id!]: b.adSlot.on })
      revalidateTag('settings')
    }
    return NextResponse.json({ ok: true, settings: await getSettings() })
  } catch (err) {
    console.error('[admin/settings]', err)
    return NextResponse.json({ error: 'Could not save that.' }, { status: 500 })
  }
}
