/**
 * One place that decides what a listing looks like: the built-in directory entry,
 * overridden by the database row its verified owner (or the admin) has edited.
 */
import { revalidatePath, revalidateTag } from 'next/cache'
import { categories, franchises, type Franchise, type FranchiseCategory, type FranchiseFinancials, type FranchiseTier } from '@/data/franchises'
import { ASK } from '@/data/clean'
import { REGIONS } from '@/lib/regions'
import { sbInsert, sbSelect, sbSelectPublic, supabaseConfigured } from '@/lib/supabase-server'
import { line, normalEmail, safeUrl, text } from './security'

export interface ListingExtra {
  tagline?: string
  highlights?: string[]
  idealCandidate?: string[]
  supportOffered?: string[]
  faqs?: { q: string; a: string }[]
  financials?: Partial<FranchiseFinancials>
  trainingWeeks?: number
  territory?: string
  regions?: string[]
}

export interface ListingRow {
  id: string
  name: string
  category: string | null
  plan: string | null
  tier: string | null
  email: string | null
  contact_name: string | null
  phone: string | null
  website: string | null
  city: string | null
  description: string | null
  long_description: string | null
  locations: number | null
  established: number | null
  logo_url: string | null
  media_images: string[] | null
  video_url: string | null
  is_vip: boolean | null
  is_featured: boolean | null
  status: string | null
  submitted_at: string | null
  updated_at: string | null
  extra: ListingExtra | null
  owner_verified: boolean | null
  spotlight: boolean | null
  has_logo: boolean | null
  media_count: number | null
}

/** Everything except the pictures and the owner's private contact details. */
const PUBLIC_COLUMNS =
  'id,name,category,tier,website,city,description,long_description,locations,established,video_url,is_vip,is_featured,status,updated_at,extra,owner_verified,spotlight,has_logo,media_count'

const TIERS: FranchiseTier[] = ['basic', 'premium', 'enterprise']
const asTier = (t: unknown): FranchiseTier => (TIERS.includes(t as FranchiseTier) ? (t as FranchiseTier) : 'basic')
const higher = (a: FranchiseTier, b: FranchiseTier) => (TIERS.indexOf(a) >= TIERS.indexOf(b) ? a : b)
const PALETTE = ['#1A5276', '#145A32', '#6C3483', '#943126', '#1F618D', '#7D6608', '#117864', '#5D4037']

export const seedListing = (id: string) => franchises.find((f) => f.id === id)

function mediaPath(id: string, n: 'logo' | number, version: string | null): string {
  return `/api/listings/${encodeURIComponent(id)}/media/${n}?v=${version ? Date.parse(version).toString(36) : '0'}`
}

/** A complete Franchise from a database row, on top of the built-in entry when there is one. */
export function toFranchise(row: Partial<ListingRow> & { id: string; name: string }, base?: Franchise): Franchise {
  const x = row.extra ?? {}
  const tier = base ? higher(asTier(row.tier), base.tier) : asTier(row.tier)
  const name = row.name || base?.name || row.id
  const hash = Array.from(row.id).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const description = row.description || base?.description || name
  const fin = base?.financials
  const words = name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean)
  return {
    id: row.id,
    name,
    tagline: x.tagline ?? base?.tagline ?? '',
    logoUrl: row.has_logo ? mediaPath(row.id, 'logo', row.updated_at ?? null) : base?.logoUrl,
    description: description.length > 240 ? description.slice(0, 240).replace(/\s+\S*$/, '') + '…' : description,
    longDescription: row.long_description || base?.longDescription || description,
    category: (categories.some((c) => c.name === row.category) ? row.category : base?.category ?? 'Business Services') as FranchiseCategory,
    tier,
    isVIP: tier === 'enterprise',
    isFeatured: !!row.is_featured || !!row.spotlight || !!base?.isFeatured || tier === 'enterprise',
    logoInitials: base?.logoInitials ?? ((words[0]?.[0] ?? 'F') + (words[1]?.[0] ?? words[0]?.[1] ?? '')).toUpperCase(),
    logoColor: base?.logoColor ?? '#FFFFFF',
    logoBg: base?.logoBg ?? PALETTE[hash % PALETTE.length],
    locations: row.locations ?? base?.locations ?? 0,
    rating: 0,
    reviews: 0,
    established: row.established || base?.established || 0,
    financials: {
      franchiseFee: x.financials?.franchiseFee || fin?.franchiseFee || ASK,
      royaltyRate: x.financials?.royaltyRate || fin?.royaltyRate || ASK,
      marketingFee: x.financials?.marketingFee || fin?.marketingFee || ASK,
      investmentMin: x.financials?.investmentMin ?? fin?.investmentMin ?? 0,
      investmentMax: x.financials?.investmentMax ?? fin?.investmentMax ?? 0,
      averageUnitVolume: x.financials?.averageUnitVolume || fin?.averageUnitVolume || ASK,
      netWorthRequired: x.financials?.netWorthRequired || fin?.netWorthRequired || ASK,
      liquidCapitalRequired: x.financials?.liquidCapitalRequired || fin?.liquidCapitalRequired || ASK,
      royaltyNotes: x.financials?.royaltyNotes || fin?.royaltyNotes,
    },
    website: safeUrl(row.website) || base?.website || '',
    phone: '',
    email: '',
    city: row.city || base?.city || 'Ontario',
    highlights: x.highlights ?? base?.highlights ?? [],
    popularityScore: base?.popularityScore ?? 0,
    // Paid plans come first, then other members, then brands that have not joined
    rank: base && !base.sourced ? base.rank : { enterprise: 100, premium: 200, basic: 900 }[tier],
    badges: base?.badges ?? [],
    trainingWeeks: x.trainingWeeks ?? base?.trainingWeeks ?? 0,
    territory: x.territory || base?.territory || ASK,
    franchiseeCount: base?.franchiseeCount ?? 0,
    parent: base?.parent ?? '',
    idealCandidate: x.idealCandidate ?? base?.idealCandidate ?? [],
    supportOffered: x.supportOffered ?? base?.supportOffered ?? [],
    mediaImages: row.media_count
      ? Array.from({ length: row.media_count }, (_, i) => mediaPath(row.id, i, row.updated_at ?? null))
      : base?.mediaImages ?? [],
    videoUrl: row.video_url || base?.videoUrl || '',
    faqs: x.faqs ?? base?.faqs ?? [],
    regions: x.regions ?? [],
    // Once a brand has checked its own page, the "imported" notice no longer applies
    sourced: base?.sourced && !row.owner_verified ? true : undefined,
    sourceSite: row.owner_verified ? undefined : base?.sourceSite,
    sourceListingUrl: row.owner_verified ? undefined : base?.sourceListingUrl,
  }
}

/** A built-in entry is only replaced by a row whose owner has been checked. */
function usable(row: ListingRow): boolean {
  return !seedListing(row.id) || !!row.owner_verified
}

function withoutContacts(f: Franchise): Franchise {
  return { ...f, email: '', phone: '' }
}

async function publicRows(): Promise<{ rows: ListingRow[]; members: Set<string>; verified: Set<string> }> {
  try {
    const [rows, accounts] = await Promise.all([
      sbSelectPublic<ListingRow>('listings', `select=${PUBLIC_COLUMNS}&order=submitted_at.desc`),
      sbSelectPublic<{ franchise_id: string; verified_at: string | null }>('accounts', 'select=franchise_id,verified_at&status=eq.active'),
    ])
    return {
      rows: rows.filter(usable),
      members: new Set(accounts.map((a) => a.franchise_id)),
      // Accounts from before email confirmation existed are members, but nobody has checked them
      verified: new Set(accounts.filter((a) => a.verified_at).map((a) => a.franchise_id)),
    }
  } catch (err) {
    console.error('[listings] Showing the built-in directory only:', err)
    return { rows: [], members: new Set(), verified: new Set() }
  }
}

/** Every listing a visitor may see. */
export async function getAllListings(): Promise<Franchise[]> {
  const { rows, members, verified } = await publicRows()
  const byId = new Map(rows.map((r) => [r.id, r]))
  const out: Franchise[] = []
  for (const f of franchises) {
    const row = byId.get(f.id)
    if (!row) out.push(withoutContacts(f))
    else if (row.status === 'approved') out.push(toFranchise(row, f))
  }
  for (const r of rows) if (!seedListing(r.id) && r.status === 'approved') out.push(toFranchise(r))
  return out.map((f) => (members.has(f.id) ? { ...f, isMember: true, ...(verified.has(f.id) ? { isVerified: true } : {}) } : f))
}

/** The same list with only what a card, a search or a filter needs, so pages stay light. */
export async function getListingCards(): Promise<Franchise[]> {
  return (await getAllListings()).map((f) => ({
    ...f, longDescription: '', faqs: [], idealCandidate: [], supportOffered: [], mediaImages: [], highlights: f.highlights.slice(0, 3), videoUrl: '',
  }))
}

export async function getListing(id: string): Promise<Franchise | null> {
  return (await getAllListings()).find((f) => f.id === id) ?? null
}

/** Refresh the public pages after a listing or an account changes. */
export function refreshListings(id?: string): void {
  revalidateTag('listings')
  if (id) revalidatePath(`/directory/${id}`)
  revalidatePath('/directory')
  revalidatePath('/')
}

// ── Editing ───────────────────────────────────────────────────────────────

const IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/
const MAX_IMAGE_CHARS = 600_000 // about 450 KB
export const MAX_PHOTOS = 6

export function image(v: unknown): string | null {
  if (typeof v !== 'string' || !v) return null
  if (v.startsWith('data:')) return v.length <= MAX_IMAGE_CHARS && IMAGE.test(v) ? v : null
  return /^https:\/\//i.test(v) ? safeUrl(v) || null : null
}

const list = (v: unknown, max: number, len: number): string[] =>
  Array.isArray(v) ? v.map((s) => line(s, len)).filter(Boolean).slice(0, max) : []

const whole = (v: unknown, max: number): number => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0
}

/** Turns whatever a form sent into safe columns. Only fields that were sent are changed. */
export function listingPatch(input: Record<string, unknown>, current: ListingRow): Record<string, unknown> {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  const extra: ListingExtra = { ...(current.extra ?? {}) }
  const has = (k: string) => input[k] !== undefined

  if (has('category') && categories.some((c) => c.name === input.category)) patch.category = input.category
  if (has('description')) patch.description = text(input.description, 600)
  if (has('longDescription')) patch.long_description = text(input.longDescription, 6000)
  if (has('website')) patch.website = safeUrl(input.website)
  if (has('phone')) patch.phone = line(input.phone, 40)
  if (has('established')) {
    const y = whole(input.established, 9999)
    patch.established = y >= 1800 && y <= new Date().getFullYear() ? y : null
  }
  if (has('locations')) patch.locations = whole(input.locations, 100000)
  if (has('videoUrl')) {
    const u = safeUrl(input.videoUrl)
    patch.video_url = /^https:\/\/((www\.)?youtube\.com|youtu\.be|(www\.)?vimeo\.com)\//.test(u) ? u : ''
  }

  // A picture that already sits on the server comes back as its address, which means "keep it"
  const existing = Array.isArray(current.media_images) ? current.media_images : []
  if (has('logoUrl') && !String(input.logoUrl).startsWith('/api/listings/')) patch.logo_url = image(input.logoUrl) ?? ''
  if (has('mediaImages') && Array.isArray(input.mediaImages)) {
    patch.media_images = input.mediaImages
      .map((m) => {
        const kept = typeof m === 'string' ? m.match(/^\/api\/listings\/[^/]+\/media\/(\d+)/) : null
        return kept ? existing[Number(kept[1])] ?? null : image(m)
      })
      .filter(Boolean)
      .slice(0, MAX_PHOTOS)
  }

  if (has('tagline')) extra.tagline = line(input.tagline, 120)
  if (has('highlights')) extra.highlights = list(input.highlights, 10, 160)
  if (has('idealCandidate')) extra.idealCandidate = list(input.idealCandidate, 10, 200)
  if (has('supportOffered')) extra.supportOffered = list(input.supportOffered, 12, 200)
  if (has('trainingWeeks')) extra.trainingWeeks = whole(input.trainingWeeks, 104)
  if (has('territory')) extra.territory = line(input.territory, 200)
  if (has('regions')) extra.regions = list(input.regions, REGIONS.length, 60).filter((r) => (REGIONS as readonly string[]).includes(r))
  if (Array.isArray(input.faqs)) {
    extra.faqs = (input.faqs as { q?: unknown; a?: unknown }[])
      .map((f) => ({ q: line(f?.q, 200), a: text(f?.a, 1200) }))
      .filter((f) => f.q && f.a)
      .slice(0, 12)
  }
  if (input.financials && typeof input.financials === 'object') {
    const f = input.financials as Record<string, unknown>
    const min = whole(f.investmentMin, 1e9)
    const max = whole(f.investmentMax, 1e9)
    extra.financials = {
      franchiseFee: line(f.franchiseFee, 80),
      royaltyRate: line(f.royaltyRate, 80),
      marketingFee: line(f.marketingFee, 80),
      averageUnitVolume: line(f.averageUnitVolume, 80),
      netWorthRequired: line(f.netWorthRequired, 80),
      liquidCapitalRequired: line(f.liquidCapitalRequired, 80),
      royaltyNotes: line(f.royaltyNotes, 300),
      investmentMin: max && min > max ? max : min,
      investmentMax: max && min > max ? min : max,
    }
  }
  patch.extra = extra
  return patch
}

export async function getListingRow(id: string): Promise<ListingRow | null> {
  return (await sbSelect<ListingRow>('listings', `id=eq.${encodeURIComponent(id)}&select=*`))[0] ?? null
}

/** Makes sure a claimed built-in listing has its own row, so its owner has something to edit. */
export async function ensureListingRow(
  id: string,
  owner: { name: string; franchiseName: string; email: string },
  checked = true,
): Promise<ListingRow> {
  const found = await getListingRow(id)
  if (found) return found
  const base = seedListing(id)
  const [row] = await sbInsert<ListingRow>('listings', {
    id,
    name: base?.name ?? owner.franchiseName,
    category: base?.category ?? '',
    plan: 'Basic',
    tier: 'basic',
    email: normalEmail(owner.email),
    contact_name: owner.name,
    website: base?.website ?? '',
    description: '',
    long_description: '',
    locations: base?.locations || null,
    established: base?.established || null,
    status: 'approved',
    owner_verified: checked,
    submitted_at: new Date().toISOString(),
  })
  return row
}

export { supabaseConfigured }
