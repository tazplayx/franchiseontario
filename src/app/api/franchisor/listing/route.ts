import { NextRequest, NextResponse } from 'next/server'
import { sbUpdateReturning } from '@/lib/supabase-server'
import { getActiveAccount, getFranchisorAccount } from '@/lib/franchisor-account'
import { ensureListingRow, getListingRow, listingPatch, refreshListings, seedListing, toFranchise, type ListingRow } from '@/lib/server/listings'
import type { AccountRow } from '@/lib/server/accounts'
import { allow } from '@/lib/server/rate-limit'

export const dynamic = 'force-dynamic'

function view(account: AccountRow, row: ListingRow | null) {
  const id = account.franchise_id
  const listing = row
    ? toFranchise({ ...row, tier: account.tier }, seedListing(id))
    : seedListing(id) ?? null
  return {
    listing: listing && { ...listing, phone: row?.phone ?? '', email: account.email },
    status: row?.status ?? (listing ? 'approved' : 'missing'),
    // A built-in page whose owner was never checked doesn't show their edits yet
    ownerChecked: !seedListing(id) || !!row?.owner_verified,
  }
}

/** The signed-in brand's own page, as it is stored. */
export async function GET(req: NextRequest) {
  try {
    const account = await getFranchisorAccount(req)
    if (!account) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 })
    return NextResponse.json(view(account, account.status === 'active' ? await getListingRow(account.franchise_id) : null))
  } catch (err) {
    console.error('[franchisor/listing GET]', err)
    return NextResponse.json({ error: 'We couldn\'t load your page.' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const account = await getActiveAccount(req)
    if (!account) return NextResponse.json({ error: 'Sign in with a confirmed account to edit your page.' }, { status: 401 })
    if (!(await allow(`listing-edit:${account.id}`, 60, 60))) return NextResponse.json({ error: 'That\'s a lot of changes in one hour. Please wait a little.' }, { status: 429 })
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) return NextResponse.json({ error: 'Nothing to save.' }, { status: 400 })
    const current = (await getListingRow(account.franchise_id))
      ?? (await ensureListingRow(account.franchise_id, { name: account.name, franchiseName: account.franchise_name, email: account.email }, !!account.verified_at))
    const [saved] = await sbUpdateReturning<ListingRow>('listings', `id=eq.${encodeURIComponent(account.franchise_id)}`, listingPatch(body, current))
    if (!saved) return NextResponse.json({ error: 'We couldn\'t find your page.' }, { status: 404 })
    refreshListings(account.franchise_id)
    return NextResponse.json({ ok: true, ...view(account, saved) })
  } catch (err) {
    console.error('[franchisor/listing PATCH]', err)
    return NextResponse.json({ error: 'We couldn\'t save your page. Please try again.' }, { status: 500 })
  }
}
