import { NextRequest, NextResponse } from 'next/server'
import { getListingCards } from '@/lib/server/listings'

export const dynamic = 'force-dynamic'

const cache = { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }

/**
 * Public. Brands that manage their own page, or with ?view=index every listing's name for search boxes,
 * or with ?ids=a,b those listings.
 * No email addresses, phone numbers or picture data.
 */
export async function GET(req: NextRequest) {
  try {
    const cards = await getListingCards()
    if (req.nextUrl.searchParams.get('view') === 'index') {
      return NextResponse.json(cards.map((f) => ({
        id: f.id, name: f.name, category: f.category, tagline: f.tagline, city: f.city,
        logoUrl: f.logoUrl, logoBg: f.logoBg, logoColor: f.logoColor, logoInitials: f.logoInitials,
      })), cache)
    }
    const ids = req.nextUrl.searchParams.get('ids')?.split(',').slice(0, 100)
    return NextResponse.json(cards.filter((f) => (ids ? ids.includes(f.id) : f.isMember)), cache)
  } catch (err) {
    console.error('[listings]', err)
    return NextResponse.json({ error: 'Could not load listings.' }, { status: 500 })
  }
}
