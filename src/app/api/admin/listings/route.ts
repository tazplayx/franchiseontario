import { NextRequest, NextResponse } from 'next/server'
import { sbSelect, sbUpdate, sbUpdateReturning, supabaseConfigured } from '@/lib/supabase-server'
import { sendNotice } from '@/lib/server/accounts'
import { requireAdmin } from '@/lib/server/admin'
import { ensureListingRow, getAllListings, getListingRow, listingPatch, refreshListings, seedListing, type ListingRow } from '@/lib/server/listings'
import { siteUrl } from '@/lib/server/mailer'
import { line } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

const STATUSES = ['pending', 'approved', 'rejected', 'removed']
const TIERS = ['basic', 'premium', 'enterprise']
const COLUMNS = 'id,name,category,plan,tier,email,contact_name,phone,website,city,description,locations,established,status,submitted_at,updated_at,is_featured,owner_verified,spotlight,has_logo,media_count'

// GET ?status=pending   rows from the database (all when status is left out)
// GET ?view=directory   everything visitors see, built-in entries included
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    if (req.nextUrl.searchParams.get('view') === 'directory') return NextResponse.json(await getAllListings())
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Database not configured' }, { status: 500 })
    const status = req.nextUrl.searchParams.get('status') ?? ''
    // A sign-up whose email isn't confirmed yet is nobody's listing
    return NextResponse.json(await sbSelect('listings', `${STATUSES.includes(status) ? `status=eq.${status}` : 'status=neq.unconfirmed'}&order=submitted_at.desc&select=${COLUMNS}`))
  } catch (err) {
    console.error('[admin/listings GET]', err)
    return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 })
  }
}

// PATCH ?id=xxx { status?, tier?, isFeatured?, name?, ...any field of the listing form }
export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: 'Database not configured' }, { status: 500 })
    const id = req.nextUrl.searchParams.get('id') ?? ''
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const seed = seedListing(id)
    const current = (await getListingRow(id)) ?? (seed ? await ensureListingRow(id, { name: '', franchiseName: seed.name, email: '' }) : null)
    if (!current) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })

    const patch = listingPatch(body, current)
    if (STATUSES.includes(body.status as string)) patch.status = body.status
    if (TIERS.includes(body.tier as string)) patch.tier = body.tier
    if (typeof body.isFeatured === 'boolean') patch.is_featured = body.isFeatured
    if (body.name !== undefined && line(body.name, 120)) patch.name = line(body.name, 120)
    if (seed) patch.owner_verified = true // an admin's change to a built-in entry has to show
    const [saved] = await sbUpdateReturning<ListingRow>('listings', `id=eq.${encodeURIComponent(id)}`, patch)
    refreshListings(id)

    if (saved?.email && patch.status && patch.status !== current.status && (patch.status === 'approved' || patch.status === 'rejected')) {
      const ok = patch.status === 'approved'
      await sendNotice(saved.email, ok ? `${saved.name} is on FranchiseOntario` : `About your ${saved.name} listing`,
        [`Hi ${saved.contact_name || 'there'},`, ok ? 'Your page is approved, and buyers can find it now.' : 'We couldn\'t approve your page as it is. Reply through the support page and we\'ll tell you what to change.'],
        ok ? { href: `${siteUrl()}/directory/${encodeURIComponent(id)}`, label: 'See your page' } : { href: `${siteUrl()}/support`, label: 'Contact support' })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/listings PATCH]', err)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}

// DELETE ?id=xxx   hides the page; nothing is erased, so it can be approved again
export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const id = req.nextUrl.searchParams.get('id') ?? ''
    const seed = seedListing(id)
    const current = (await getListingRow(id)) ?? (seed ? await ensureListingRow(id, { name: '', franchiseName: seed.name, email: '' }) : null)
    if (!current) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })
    await sbUpdate('listings', `id=eq.${encodeURIComponent(id)}`, { status: 'removed', updated_at: new Date().toISOString(), ...(seed ? { owner_verified: true } : {}) })
    refreshListings(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/listings DELETE]', err)
    return NextResponse.json({ error: 'Could not hide that listing' }, { status: 500 })
  }
}
