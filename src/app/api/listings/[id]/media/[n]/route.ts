import { NextResponse } from 'next/server'
import { sbSelect, supabaseConfigured } from '@/lib/supabase-server'
import { imageResponse } from '@/lib/server/images'
import { MAX_PHOTOS } from '@/lib/server/listings'

export const dynamic = 'force-dynamic'

/** One picture of an approved listing: n is "logo" or the photo's position. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params
  const notFound = () => new NextResponse('Not found', { status: 404 })
  if (!supabaseConfigured() || (n !== 'logo' && !(/^\d$/.test(n) && Number(n) < MAX_PHOTOS))) return notFound()
  try {
    const column = n === 'logo' ? 'logo_url' : `media_images->>${n}`
    const [row] = await sbSelect<{ picture: string | null }>('listings', `id=eq.${encodeURIComponent(id)}&status=eq.approved&select=picture:${column}`)
    return imageResponse(row?.picture)
  } catch (err) {
    console.error('[media]', err)
    return notFound()
  }
}
