'use client'
import { useState, useMemo, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { MapPin, Search, SlidersHorizontal, Crown, DollarSign, Filter, X, ArrowRight } from 'lucide-react'
import { categories, type Franchise, type FranchiseTier } from '@/data/categories'
import { REGIONS } from '@/lib/regions'
import FranchiseCard from '@/components/FranchiseCard'
import Link from 'next/link'
import Billboard from '@/components/Billboard'

type SortKey = 'rank' | 'newest' | 'alpha' | 'locations'
type InvestmentBracket = 'all' | 'under150' | '150to350' | '350to600' | 'over600'

const PAGE_SIZE = 12

const investmentBrackets: { key: InvestmentBracket; label: string; sub: string }[] = [
  { key: 'all', label: 'Any budget', sub: '' },
  { key: 'under150', label: 'Under $150K', sub: 'Lower-cost concepts' },
  { key: '150to350', label: '$150K – $350K', sub: 'Mid-market' },
  { key: '350to600', label: '$350K – $600K', sub: 'Full-service' },
  { key: 'over600', label: '$600K+', sub: 'Premium flagship' },
]

const SORTS: SortKey[] = ['rank', 'newest', 'alpha', 'locations']
const TIER_KEYS: FranchiseTier[] = ['basic', 'premium', 'enterprise']

/** Brackets go by the starting cost, so a brand is in one bracket only. */
function inBracket(min: number, b: InvestmentBracket): boolean {
  if (b === 'all') return true
  if (!min) return false
  if (b === 'under150') return min < 150_000
  if (b === '150to350') return min >= 150_000 && min < 350_000
  if (b === '350to600') return min >= 350_000 && min < 600_000
  return min >= 600_000
}

export default function DirectoryBrowser({ listings: liveListings }: { listings: Franchise[] }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [tier, setTier] = useState<FranchiseTier | 'all'>('all')
  const [category, setCategory] = useState('all')
  const [sort, setSort] = useState<SortKey>('rank')
  const [investment, setInvestment] = useState<InvestmentBracket>('all')
  const [region, setRegion] = useState('all')
  const [verified, setVerified] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [page, setPage] = useState(1)
  const resultsRef = useRef<HTMLDivElement>(null)

  // Live search dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [dropdownFranchises, setDropdownFranchises] = useState<Franchise[]>([])
  const [dropdownCategories, setDropdownCategories] = useState<typeof categories>([])
  const searchRef = useRef<HTMLDivElement>(null)

  // Filters live in the address, so a search can be shared and the Back button returns to it
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const has = (list: readonly string[], v: string | null): v is string => !!v && list.includes(v)
    const cat = params.get('category')
    const [t, i, r, o] = ['tier', 'budget', 'region', 'sort'].map((k) => params.get(k))
    setQuery(params.get('q') ?? '')
    if (has(categories.map((c) => c.name), cat)) setCategory(cat)
    else if (cat && !params.get('q')) setQuery(cat)
    if (has(TIER_KEYS, t)) setTier(t as FranchiseTier)
    if (has(investmentBrackets.map((b) => b.key), i)) setInvestment(i as InvestmentBracket)
    if (has(REGIONS, r)) setRegion(r)
    if (has(SORTS, o)) setSort(o as SortKey)
    if (params.get('verified') === '1') setVerified(true)
    const p = Number(params.get('page'))
    setPage(Number.isInteger(p) && p > 0 ? p : 1)
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (category !== 'all') params.set('category', category)
    if (region !== 'all') params.set('region', region)
    if (investment !== 'all') params.set('budget', investment)
    if (tier !== 'all') params.set('tier', tier)
    if (verified) params.set('verified', '1')
    if (sort !== 'rank') params.set('sort', sort)
    if (page > 1) params.set('page', String(page))
    const qs = params.toString()
    window.history.replaceState(window.history.state, '', qs ? `?${qs}` : window.location.pathname)
  }, [loaded, query, category, region, investment, tier, verified, sort, page])

  // Live dropdown — fires on every keystroke
  useEffect(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      setDropdownFranchises([])
      setDropdownCategories([])
      setDropdownOpen(false)
      return
    }

    // Match franchises by brand name, tagline, or category
    const matchedFranchises = liveListings
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          f.tagline.toLowerCase().includes(q)
      )
      .slice(0, 6)

    // Match categories by name
    const matchedCategories = categories
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 3)

    setDropdownFranchises(matchedFranchises)
    setDropdownCategories(matchedCategories)
    setDropdownOpen(matchedFranchises.length > 0 || matchedCategories.length > 0)
  }, [query, liveListings])

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const goToListing = (id: string) => {
    setDropdownOpen(false)
    router.push(`/directory/${id}`)
  }

  const pickCategory = (catName: string) => {
    setDropdownOpen(false)
    setCategory(catName)
  }

  const filtered = useMemo(() => {
    let list = [...liveListings]

    if (query) {
      const q = query.toLowerCase()
      list = list.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          f.tagline.toLowerCase().includes(q)
      )
    }
    if (tier !== 'all') list = list.filter((f) => f.tier === tier)
    if (category !== 'all') list = list.filter((f) => f.category === category)

    if (verified) list = list.filter((f) => f.isVerified)
    list = list.filter((f) => inBracket(f.financials.investmentMin, investment))

    switch (sort) {
      case 'rank':      list.sort((a, b) => a.rank - b.rank); break
      case 'newest':    list.sort((a, b) => b.established - a.established); break
      case 'alpha':     list.sort((a, b) => a.name.localeCompare(b.name)); break
      case 'locations': list.sort((a, b) => b.locations - a.locations); break
    }

    // Brands that named this region come first. Most have not said, so they stay in the list, marked.
    if (region !== 'all') {
      const said = (f: Franchise) => (f.regions?.includes(region) ? 0 : 1)
      list = list.filter((f) => !f.regions?.length || f.regions.includes(region)).sort((a, b) => said(a) - said(b))
    }

    return list
  }, [query, tier, category, sort, investment, region, verified, liveListings])

  const noFigure = investment === 'all' ? 0 : liveListings.filter((f) => !f.financials.investmentMin).length
  const openHere = region === 'all' ? 0 : filtered.filter((f) => f.regions?.includes(region)).length

  // A changed filter starts again at page 1
  const filterKey = [query, tier, category, sort, investment, region, verified].join('|')
  const lastKey = useRef<string | null>(null)
  useEffect(() => {
    if (!loaded) return
    if (lastKey.current !== null && lastKey.current !== filterKey) setPage(1)
    lastKey.current = filterKey
  }, [loaded, filterKey])

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const shown = Math.min(page, Math.max(1, totalPages))
  const paginated = filtered.slice((shown - 1) * PAGE_SIZE, shown * PAGE_SIZE)

  function goToPage(p: number) {
    setPage(p)
    // Scroll results area back to top smoothly
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const tierCounts = {
    all: liveListings.length,
    enterprise: liveListings.filter((f) => f.tier === 'enterprise').length,
    premium: liveListings.filter((f) => f.tier === 'premium').length,
    basic: liveListings.filter((f) => f.tier === 'basic').length,
  }

  const activeFiltersCount = [
    tier !== 'all',
    category !== 'all',
    investment !== 'all',
    region !== 'all',
    verified,
    query !== '',
  ].filter(Boolean).length

  function clearAllFilters() {
    setQuery('')
    setTier('all')
    setCategory('all')
    setInvestment('all')
    setRegion('all')
    setVerified(false)
    setSort('rank')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Page header */}
      <div className="bg-white border-b border-gray-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-1">
            Ontario Franchise Directory — Canada-Wide Brands
          </h1>
          <p className="text-gray-500 text-sm mb-5">
            Browse {liveListings.length} franchise listings across {categories.length} categories — Ontario-based brands and Canada's top national concepts
          </p>

          {/* Search with live dropdown */}
          <div ref={searchRef} className="relative max-w-2xl">
            <div className="flex items-center bg-white border-2 border-gray-200 rounded-xl overflow-hidden focus-within:border-red-400 transition-colors">
              <div className="pl-4 text-gray-400 shrink-0">
                <Search size={18} />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setDropdownOpen(false)
                }}
                onFocus={() => (dropdownFranchises.length > 0 || dropdownCategories.length > 0) && setDropdownOpen(true)}
                placeholder="Search by brand name, category, or keyword..."
                className="flex-1 px-3 py-3 text-sm text-gray-700 outline-none bg-transparent"
                autoComplete="off"
              />
              {query && (
                <button
                  onClick={() => { setQuery(''); setDropdownOpen(false) }}
                  className="px-3 text-gray-400 hover:text-gray-600 shrink-0"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Live dropdown */}
            {dropdownOpen && (dropdownFranchises.length > 0 || dropdownCategories.length > 0) && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl border border-gray-200 shadow-2xl z-50 overflow-hidden">

                {/* Category shortcuts */}
                {dropdownCategories.length > 0 && (
                  <>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-4 pt-3 pb-1">
                      Browse Category
                    </p>
                    {dropdownCategories.map((cat) => (
                      <button
                        key={cat.name}
                        onMouseDown={() => pickCategory(cat.name)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-red-50 transition-colors text-left"
                      >
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0"
                          style={{ background: cat.bg }}
                        >
                          {cat.icon}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 text-sm">{cat.name}</div>
                          <div className="text-[11px] text-gray-400">Filter by category</div>
                        </div>
                        <ArrowRight size={13} className="text-gray-300 shrink-0" />
                      </button>
                    ))}
                  </>
                )}

                {/* Brand results */}
                {dropdownFranchises.length > 0 && (
                  <>
                    <p className={`text-[10px] font-bold text-gray-400 uppercase tracking-widest px-4 pb-1 ${dropdownCategories.length > 0 ? 'pt-2 border-t border-gray-100 mt-1' : 'pt-3'}`}>
                      Matching Brands
                    </p>
                    {dropdownFranchises.map((f) => (
                      <button
                        key={f.id}
                        onMouseDown={() => goToListing(f.id)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-red-50 transition-colors text-left border-t border-gray-50 first:border-0"
                      >
                        {f.logoUrl ? (
                          <img
                            src={f.logoUrl}
                            alt=""
                            className="w-9 h-9 rounded-xl object-contain bg-gray-50 border border-gray-100 shrink-0 p-0.5"
                            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                          />
                        ) : (
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-[10px] font-black shrink-0"
                            style={{ background: f.logoBg, color: f.logoColor }}
                          >
                            {f.logoInitials}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 text-sm leading-tight truncate">{f.name}</div>
                          <div className="text-[11px] text-gray-400 mt-0.5">{f.category} · {f.city}</div>
                        </div>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                          f.tier === 'enterprise' ? 'bg-amber-100 text-amber-700' :
                          f.tier === 'premium' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-500'
                        }`}>
                          {f.tier.toUpperCase()}
                        </span>
                        <ArrowRight size={13} className="text-gray-300 shrink-0" />
                      </button>
                    ))}
                  </>
                )}

                {/* See all */}
                <button
                  onMouseDown={() => setDropdownOpen(false)}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors border-t border-gray-100 text-left"
                >
                  See all {filtered.length} results below →
                </button>
              </div>
            )}
          </div>

          {/* Quick investment filter pills */}
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="text-xs text-gray-500 self-center mr-1 font-medium">Budget:</span>
            {investmentBrackets.map((b) => (
              <button
                key={b.key}
                onClick={() => setInvestment(b.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  investment === b.key
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-red-300 hover:text-red-600'
                }`}
              >
                {b.label}
                {investment === b.key && ' ✓'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <Billboard slot="directory-top" />
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar filters */}
          <aside className="lg:w-64 shrink-0 space-y-5">

            {/* Active filters summary */}
            {activeFiltersCount > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Filter size={14} className="text-red-500" />
                    <span className="text-red-700 font-semibold">{activeFiltersCount} filter{activeFiltersCount > 1 ? 's' : ''} active</span>
                  </div>
                  <button onClick={clearAllFilters} className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center gap-1">
                    <X size={12} /> Clear all
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {query && (
                    <span className="inline-flex items-center gap-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold px-2 py-1 rounded-full">
                      Search: "{query}"
                      <button onMouseDown={() => setQuery('')}><X size={10} /></button>
                    </span>
                  )}
                  {tier !== 'all' && (
                    <span className="inline-flex items-center gap-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold px-2 py-1 rounded-full capitalize">
                      Tier: {tier}
                      <button onMouseDown={() => setTier('all')}><X size={10} /></button>
                    </span>
                  )}
                  {category !== 'all' && (
                    <span className="inline-flex items-center gap-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold px-2 py-1 rounded-full">
                      {categories.find(c => c.name === category)?.icon} {category}
                      <button onMouseDown={() => setCategory('all')}><X size={10} /></button>
                    </span>
                  )}
                  {investment !== 'all' && (
                    <span className="inline-flex items-center gap-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold px-2 py-1 rounded-full">
                      {investmentBrackets.find(b => b.key === investment)?.label}
                      <button onMouseDown={() => setInvestment('all')}><X size={10} /></button>
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Investment filter */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <label className="font-bold text-gray-900 text-sm mb-2 flex items-center gap-2">
                <DollarSign size={14} className="text-green-500" />
                Investment Budget
              </label>
              <select
                value={investment}
                onChange={(e) => setInvestment(e.target.value as InvestmentBracket)}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-red-400 bg-white text-gray-700"
              >
                {investmentBrackets.map(({ key, label }) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>

            {/* Region filter */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <label htmlFor="f-region" className="font-bold text-gray-900 text-sm mb-2 flex items-center gap-2">
                <MapPin size={14} className="text-red-500" />
                Where you want to open
              </label>
              <select id="f-region" value={region} onChange={(e) => setRegion(e.target.value)}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-red-400 bg-white text-gray-700">
                <option value="all">Anywhere in Ontario</option>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            {/* Verified filter */}
            <label className="bg-white rounded-xl border border-gray-200 p-4 flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-0.5 w-4 h-4 accent-red-600" />
              <span className="text-sm">
                <span className="block font-bold text-gray-900">Verified brands only</span>
                <span className="block text-xs text-gray-500 mt-0.5">The brand runs its own page and gets your enquiry directly.</span>
              </span>
            </label>

            {/* Tier filter */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <label className="font-bold text-gray-900 text-sm mb-2 flex items-center gap-2">
                <Crown size={14} className="text-amber-500" />
                Listing Tier
              </label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as FranchiseTier | 'all')}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-red-400 bg-white text-gray-700"
              >
                <option value="all">All Tiers ({tierCounts.all})</option>
                <option value="enterprise">Enterprise ({tierCounts.enterprise})</option>
                <option value="premium">Premium ({tierCounts.premium})</option>
                <option value="basic">Basic ({tierCounts.basic})</option>
              </select>
            </div>

            {/* Category filter */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <label className="font-bold text-gray-900 text-sm mb-2 flex items-center gap-2">
                <SlidersHorizontal size={14} className="text-gray-400" />
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-red-400 bg-white text-gray-700"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.name} value={cat.name}>{cat.icon} {cat.name}</option>
                ))}
              </select>
            </div>

            {/* Quiz CTA */}
            <div className="bg-gradient-to-br from-red-600 to-red-800 rounded-xl p-4 text-white">
              <div className="text-2xl mb-2">🎯</div>
              <h4 className="font-bold text-sm mb-1 text-white">Not sure where to start?</h4>
              <p className="text-red-100 text-xs mb-3">Take our 2-min Franchise Fit Quiz to find your perfect match.</p>
              <Link href="/quiz" className="block text-center bg-white text-red-600 font-bold text-xs py-2 rounded-lg hover:bg-red-50 transition-colors">
                Take the Quiz →
              </Link>
            </div>

            {/* List CTA */}
            <div className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl p-4 text-white">
              <div className="text-2xl mb-2">🏢</div>
              <h4 className="font-bold text-sm mb-1 text-white">List Your Franchise</h4>
              <p className="text-gray-400 text-xs mb-3">Start free — no credit card required</p>
              <Link href="/register" className="block text-center bg-white text-gray-900 font-bold text-xs py-2 rounded-lg hover:bg-gray-100 transition-colors">
                Get Started →
              </Link>
            </div>
          </aside>

          {/* Main content */}
          <div className="flex-1 min-w-0">
            {/* Sort bar */}
            <div className="bg-white rounded-xl border border-gray-200 p-3 mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <p className="text-sm text-gray-500">
                  {filtered.length === 0 ? (
                    <>No results</>
                  ) : (
                    <>
                      Showing{' '}
                      <span className="font-semibold text-gray-900">
                        {(shown - 1) * PAGE_SIZE + 1}–{Math.min(shown * PAGE_SIZE, filtered.length)}
                      </span>
                      {' '}of{' '}
                      <span className="font-semibold text-gray-900">{filtered.length}</span>{' '}
                      franchise{filtered.length !== 1 ? 's' : ''}
                      {query && <span> for &ldquo;<span className="text-red-600">{query}</span>&rdquo;</span>}
                    </>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 whitespace-nowrap">Sort by:</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 outline-none focus:border-red-400"
                >
                  <option value="rank">Featured first</option>
                  <option value="locations">Most locations</option>
                  <option value="newest">Newest brand</option>
                  <option value="alpha">A–Z</option>
                </select>
              </div>
            </div>

            {/* Active filter chips — inline above results */}
            {activeFiltersCount > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="text-xs text-gray-500 font-medium">Filtering by:</span>
                {query && (
                  <span className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                    <Search size={11} />
                    &ldquo;{query}&rdquo;
                    <button onClick={() => setQuery('')} className="hover:text-red-900 ml-0.5">
                      <X size={11} />
                    </button>
                  </span>
                )}
                {tier !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold px-3 py-1.5 rounded-full capitalize">
                    <Crown size={11} />
                    {tier}
                    <button onClick={() => setTier('all')} className="hover:text-amber-900 ml-0.5">
                      <X size={11} />
                    </button>
                  </span>
                )}
                {category !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                    {categories.find(c => c.name === category)?.icon}
                    {category}
                    <button onClick={() => setCategory('all')} className="hover:text-blue-900 ml-0.5">
                      <X size={11} />
                    </button>
                  </span>
                )}
                {investment !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 bg-green-50 border border-green-200 text-green-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                    <DollarSign size={11} />
                    {investmentBrackets.find(b => b.key === investment)?.label}
                    <button onClick={() => setInvestment('all')} className="hover:text-green-900 ml-0.5">
                      <X size={11} />
                    </button>
                  </span>
                )}
                {region !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 bg-gray-100 border border-gray-200 text-gray-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                    {region}
                    <button aria-label="Remove region" onClick={() => setRegion('all')} className="ml-0.5"><X size={11} /></button>
                  </span>
                )}
                {verified && (
                  <span className="inline-flex items-center gap-1.5 bg-gray-100 border border-gray-200 text-gray-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                    Verified brands
                    <button aria-label="Show all brands" onClick={() => setVerified(false)} className="ml-0.5"><X size={11} /></button>
                  </span>
                )}
                <button
                  onClick={clearAllFilters}
                  className="text-xs text-gray-400 hover:text-red-600 font-medium underline underline-offset-2 ml-1"
                >
                  Clear all
                </button>
              </div>
            )}

            {(noFigure > 0 || region !== 'all') && (
              <p className="text-xs text-gray-600 mb-4">
                {region !== 'all' && <>{openHere === 0 ? 'No brand here has named this region yet, so these are brands that haven\u2019t said where they are opening.' : `${openHere} ${openHere === 1 ? 'brand has' : 'brands have'} named this region and ${openHere === 1 ? 'comes' : 'come'} first.`} </>}
                {noFigure > 0 && <>{noFigure} brands don&apos;t publish a starting cost, so a budget filter hides them.</>}
              </p>
            )}

          <div ref={resultsRef} className="scroll-mt-4" />
            {filtered.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
                <div className="text-4xl mb-3">🔍</div>
                <h3 className="font-bold text-gray-800 mb-1">No franchises found</h3>
                <p className="text-sm text-gray-500 mb-4">Try adjusting your search or filters</p>
                <button
                  onClick={clearAllFilters}
                  className="text-sm text-red-600 hover:underline"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {paginated.map((franchise) => (
                  <div key={franchise.id} className="relative">
                    <FranchiseCard
                      franchise={franchise}
                    />
                    {region !== 'all' && (
                      <p className={`mt-1.5 text-center text-[11px] ${franchise.regions?.includes(region) ? 'text-green-700 font-semibold' : 'text-gray-500'}`}>
                        {franchise.regions?.includes(region) ? 'Looking to open here' : 'Hasn\u2019t said where it is opening'}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex flex-col items-center gap-4">
                <div className="flex items-center gap-1.5">
                  {/* Prev */}
                  <button
                    onClick={() => goToPage(shown - 1)}
                    disabled={shown === 1}
                    className="flex items-center gap-1 px-3 py-2 text-sm font-semibold rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-red-300 hover:text-red-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    ← Prev
                  </button>

                  {/* Page numbers */}
                  {(() => {
                    const pages: (number | '…')[] = []
                    if (totalPages <= 7) {
                      for (let i = 1; i <= totalPages; i++) pages.push(i)
                    } else {
                      pages.push(1)
                      if (shown > 3) pages.push('…')
                      for (let i = Math.max(2, shown - 1); i <= Math.min(totalPages - 1, shown + 1); i++) pages.push(i)
                      if (shown < totalPages - 2) pages.push('…')
                      pages.push(totalPages)
                    }
                    return pages.map((p, i) =>
                      p === '…' ? (
                        <span key={`ellipsis-${i}`} className="px-2 text-gray-400 text-sm select-none">…</span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => goToPage(p as number)}
                          className={`w-9 h-9 rounded-lg text-sm font-semibold border transition-all ${
                            shown === p
                              ? 'bg-red-600 text-white border-red-600 shadow-sm'
                              : 'bg-white text-gray-600 border-gray-200 hover:border-red-300 hover:text-red-600'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )
                  })()}

                  {/* Next */}
                  <button
                    onClick={() => goToPage(shown + 1)}
                    disabled={shown === totalPages}
                    className="flex items-center gap-1 px-3 py-2 text-sm font-semibold rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-red-300 hover:text-red-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    Next →
                  </button>
                </div>
                <p className="text-xs text-gray-400">
                  Page {shown} of {totalPages} · {filtered.length} total listings
                </p>
              </div>
            )}

            <div className="mt-6 text-center">
              <p className="text-xs text-gray-400 mb-3">More franchise brands being added regularly.</p>
              <Link href="/register" className="text-sm text-red-600 font-medium hover:underline">
                Add your franchise listing →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
