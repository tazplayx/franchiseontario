import { NextRequest, NextResponse } from 'next/server'
import { sbDelete, sbInsert, sbSelect, sbUpdate, supabaseConfigured } from '@/lib/supabase-server'
import { hashPassword } from '@/lib/password'
import { accountByEmail, domainMatches, MIN_PASSWORD, sendConfirmEmail } from '@/lib/server/accounts'
import { getListing, getListingRow, listingPatch, type ListingRow } from '@/lib/server/listings'
import { allow } from '@/lib/server/rate-limit'
import { ipHash, line, newId, normalEmail, text } from '@/lib/server/security'

export const dynamic = 'force-dynamic'

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

/**
 * Creates a brand account, for a new franchise or to claim a listed one (franchiseId).
 * Nothing is unlocked here: the email address is confirmed first, and a claim is checked after that.
 */
export async function POST(req: NextRequest) {
  const fail = (error: string, status: number, more = {}) => NextResponse.json({ error, ...more }, { status })
  try {
    if (!supabaseConfigured()) return fail('Sign-up isn\'t available right now. Please try again later.', 503)
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!b) return fail('Please fill in the form again.', 400)
    const email = normalEmail(b.email)
    const name = line(b.contactName, 100)
    const password = typeof b.password === 'string' ? b.password : ''
    if (!name) return fail('Please enter your name.', 400)
    if (!email) return fail('Please enter a valid email address.', 400)
    if (password.length < MIN_PASSWORD || password.length > 200) return fail(`Your password needs at least ${MIN_PASSWORD} characters.`, 400)
    if (!(await allow(`register:${ipHash(req)}`, 10, 60))) return fail('Too many sign-ups from this connection. Please try again in an hour.', 429)

    const existing = await accountByEmail(email)
    if (existing && existing.status !== 'unverified') return fail('An account with this email already exists. Please sign in.', 409)

    const claimId = line(b.franchiseId, 120)
    const claimed = claimId ? await getListing(claimId) : null
    if (claimId && !claimed) return fail('We couldn\'t find that listing.', 404)

    let franchiseId = claimed?.id ?? ''
    const franchiseName = claimed?.name ?? line(b.franchiseName, 120)
    if (!claimed) {
      const slug = slugify(franchiseName)
      if (slug.length < 2) return fail('Please enter your franchise name.', 400)
      if (await getListing(slug)) return fail(`${franchiseName} is already listed. Claim the page instead, so you keep its enquiries.`, 409, { claimUrl: `/claim/${slug}` })
      // Someone else's unfinished sign-up may hold the short address
      const taken = await getListingRow(slug)
      const own = taken && existing && existing.franchise_id === slug
      franchiseId = taken && !own ? `${slug}-${newId('x').slice(-5).toLowerCase()}` : slug
    }

    // An unfinished sign-up with this address is replaced. Its old link stops working, because the password changed.
    if (existing) {
      await sbDelete('accounts', `id=eq.${encodeURIComponent(existing.id)}&status=eq.unverified`)
      await sbDelete('claims', `claimant_email=eq.${encodeURIComponent(email)}&status=eq.unconfirmed`)
      if (existing.franchise_id !== franchiseId) {
        await sbDelete('listings', `id=eq.${encodeURIComponent(existing.franchise_id)}&status=eq.unconfirmed&email=eq.${encodeURIComponent(email)}`)
      }
    }

    const now = new Date().toISOString()
    const account = {
      id: newId('fa'), franchise_id: franchiseId, franchise_name: franchiseName, name, email,
      title: line(b.title, 100), password_hash: hashPassword(password),
      tier: 'basic', // paid plans are switched on only by a confirmed payment
      status: 'unverified', registered_at: now,
    }
    await sbInsert('accounts', account)

    if (claimed) {
      await sbInsert('claims', {
        id: newId('claim'), franchise_id: franchiseId, franchise_name: franchiseName,
        claimant_name: name, claimant_email: email, claimant_title: account.title,
        message: text(b.message, 2000), domain_match: domainMatches(email, claimed.website),
        source_listing_url: claimed.sourceListingUrl ?? '', source_site: claimed.sourceSite ?? '',
        status: 'unconfirmed', submitted_at: now,
      })
    } else {
      const blank = { id: franchiseId, extra: null, media_images: [] } as unknown as ListingRow
      const row = {
        name: franchiseName, plan: 'Basic', tier: 'basic', email, contact_name: name, city: '',
        ...listingPatch({ ...b, longDescription: b.description }, blank),
        status: 'unconfirmed', submitted_at: now,
      }
      const mine = await sbSelect('listings', `id=eq.${encodeURIComponent(franchiseId)}&select=id`)
      if (mine.length) await sbUpdate('listings', `id=eq.${encodeURIComponent(franchiseId)}`, row)
      else await sbInsert('listings', { id: franchiseId, ...row })
    }

    const mail = await sendConfirmEmail(account)
    return NextResponse.json({ ok: true, email, emailSent: mail.sent })
  } catch (err) {
    console.error('[register]', err)
    return fail('We couldn\'t create your account. Please try again.', 500)
  }
}
