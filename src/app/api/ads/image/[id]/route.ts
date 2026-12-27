import { NextRequest, NextResponse } from 'next/server'
import { sbSelect, supabaseConfigured } from '@/lib/supabase-server'
import { requireAdmin } from '@/lib/server/admin'
import { imageResponse } from '@/lib/server/images'

export const dynamic = 'force-dynamic'

/** An ad's picture. Before approval only the admin can see it. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const notFound = () => new NextResponse('Not found', { status: 404 })
  if (!supabaseConfigured()) return notFound()
  try {
    const [ad] = await sbSelect<{ image_url: string | null; status: string }>('ad_campaigns', `id=eq.${encodeURIComponent(id)}&select=image_url,status`)
    if (!ad?.image_url || (ad.status !== 'active' && (await requireAdmin(req)))) return notFound()
    const res = imageResponse(ad.image_url)
    if (ad.status !== 'active') res.headers.set('Cache-Control', 'private, no-store')
    return res
  } catch (err) {
    console.error('[ad image]', err)
    return notFound()
  }
}
