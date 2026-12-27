'use client'
/** Everything on a franchise's public page. The brand edits it from its dashboard. */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  MapPin, Globe, TrendingUp, Calendar,
  Crown, ChevronRight, Building2, DollarSign, BadgeCheck,
  Video, Pencil,
} from 'lucide-react'
import ClientLeadSection from '@/components/ClientLeadSection'
import RelatedListings from '@/components/RelatedListings'
import RecentlyViewed from '@/components/RecentlyViewed'
import Billboard from '@/components/Billboard'
import WishlistButton from '@/components/WishlistButton'
import { recordView } from '@/lib/recently-viewed'
import { ASK, investmentLabel, known, locationsLabel } from '@/data/clean'
import type { Franchise } from '@/data/categories'

const CATEGORY_BG: Record<string, string> = {
  'Bar & Grill':          'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&h=400&fit=crop&auto=format',
  'Seafood':              'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=1200&h=400&fit=crop&auto=format',
  'Coffee & Café':        'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1200&h=400&fit=crop&auto=format',
  'Fast Food':            'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1200&h=400&fit=crop&auto=format',
  'Pizza':                'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=1200&h=400&fit=crop&auto=format',
  'Specialty Food':       'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&h=400&fit=crop&auto=format',
  'Bakery & Desserts':    'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=1200&h=400&fit=crop&auto=format',
  'Healthy Eating':       'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=1200&h=400&fit=crop&auto=format',
  'Fitness & Wellness':   'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=1200&h=400&fit=crop&auto=format',
  'Health & Medical':     'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=1200&h=400&fit=crop&auto=format',
  'Senior Care':          'https://images.unsplash.com/photo-1576765608866-5b51046452be?w=1200&h=400&fit=crop&auto=format',
  'Sports & Recreation':  'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1200&h=400&fit=crop&auto=format',
  'Home Services':        'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=1200&h=400&fit=crop&auto=format',
  'Cleaning Services':    'https://images.unsplash.com/photo-1527515545081-5db817172677?w=1200&h=400&fit=crop&auto=format',
  'Real Estate':          'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&h=400&fit=crop&auto=format',
  'Education':            'https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?w=1200&h=400&fit=crop&auto=format',
  "Children's Services":  'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=1200&h=400&fit=crop&auto=format',
  'Financial Services':   'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&h=400&fit=crop&auto=format',
  'Business Services':    'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=1200&h=400&fit=crop&auto=format',
  'Technology & IT':      'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&h=400&fit=crop&auto=format',
  'Printing & Signs':     'https://images.unsplash.com/photo-1524234107056-1c1f48f64ab8?w=1200&h=400&fit=crop&auto=format',
  'Retail':               'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&h=400&fit=crop&auto=format',
  'Automotive':           'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&h=400&fit=crop&auto=format',
  'Beauty & Salon':       'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=1200&h=400&fit=crop&auto=format',
  'Pet Services':         'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1200&h=400&fit=crop&auto=format',
  'Travel & Hospitality': 'https://images.unsplash.com/photo-1488085061387-422e29b40080?w=1200&h=400&fit=crop&auto=format',
}

function toEmbedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vm = url.match(/vimeo\.com\/(\d+)/)
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`
  return null
}

export default function ClientListingBody({ listing: f, related }: { listing: Franchise; related: Franchise[] }) {
  const [isOwner, setIsOwner] = useState(false)
  const [logoError, setLogoError] = useState(false)

  useEffect(() => {
    recordView({ id: f.id, name: f.name, category: f.category })
    fetch('/api/auth/login', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setIsOwner(d?.session?.franchiseId === f.id && d.session.status === 'active'))
      .catch(() => {})
  }, [f.id, f.name, f.category])

  // ── Logo display ─────────────────────────────────────────────────────────────
  const logoEl = (f.logoUrl && !logoError) ? (
    <img src={f.logoUrl} alt="Franchise logo" className="w-24 h-24 rounded-2xl object-contain shadow-md shrink-0 border border-gray-100 bg-white p-1" onError={() => setLogoError(true)} />
  ) : (
    <div className="w-24 h-24 rounded-2xl flex items-center justify-center text-2xl font-bold shadow-md shrink-0 border border-gray-100" style={{ background: f.logoBg, color: f.logoColor }}>
      {f.logoInitials}
    </div>
  )

  // ── Video/photo media ─────────────────────────────────────────────────────────
  const embedUrl = f.videoUrl ? toEmbedUrl(f.videoUrl) : null
  const hasMedia = (f.mediaImages?.length ?? 0) > 0 || !!f.videoUrl

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Hero image strip ─────────────────────────────────────────────────── */}
      {(() => {
        const heroSrc = f.mediaImages?.[0] || CATEGORY_BG[f.category]
        if (!heroSrc) return null
        return (
          <div className="w-full h-48 md:h-64 overflow-hidden relative">
            <img
              src={heroSrc}
              alt={`${f.name} hero`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/50" />
          </div>
        )
      })()}

      {/* ── Hero banner ──────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-gray-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-sm text-gray-400 mb-6">
            <Link href="/" className="hover:text-red-600 transition-colors">Home</Link>
            <ChevronRight size={14} />
            <Link href="/directory" className="hover:text-red-600 transition-colors">Directory</Link>
            <ChevronRight size={14} />
            <span className="text-gray-700 font-medium">{f.name}</span>
          </div>

          <div className="flex flex-col md:flex-row items-start gap-7">
            {/* Logo */}
            <div className="relative shrink-0">
              {logoEl}
            </div>

            {/* Info */}
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {f.isVIP && <span className="vip-badge inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full"><Crown size={10} /> VIP Enterprise</span>}
                {f.sourced && (
                  <a href={f.sourceListingUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-full hover:bg-blue-200 transition-colors">
                    From {f.sourceSite}
                  </a>
                )}
                <span className="bg-gray-100 text-gray-600 text-xs font-medium px-2.5 py-1 rounded-full">{f.category}</span>
                {f.established > 0 && <span className="bg-gray-100 text-gray-600 text-xs font-medium px-2.5 py-1 rounded-full">Est. {f.established}</span>}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-1">{f.name}</h1>
              {f.tagline && <p className="text-gray-400 text-base italic mb-2">&ldquo;{f.tagline}&rdquo;</p>}
              <div className="flex flex-wrap items-center gap-4 mt-2">
                <div className="flex items-center gap-1.5 text-gray-500 text-sm"><MapPin size={13} className="text-red-500" />{f.locations > 0 ? `${locationsLabel(f.locations)} locations in Canada` : f.city}</div>
                {f.parent && f.parent !== f.name && <div className="flex items-center gap-1.5 text-gray-500 text-sm"><Building2 size={13} className="text-gray-400" />{f.parent}</div>}
              </div>
            </div>

            {/* CTA */}
            <div className="shrink-0 flex flex-col gap-2 w-full md:w-auto">
              {isOwner && (
                <Link href="/dashboard?tab=listing" className="flex items-center justify-center gap-2 bg-gray-900 hover:bg-gray-800 text-white px-6 py-2.5 rounded-xl font-semibold text-sm transition-all w-full">
                  <Pencil size={14} /> Edit This Listing
                </Link>
              )}
              <ClientLeadSection franchiseId={f.id} franchiseName={f.name} isMember={!!f.isMember} openFromLink />
              {f.website && (
              <a href={f.website} target="_blank" rel="noopener noreferrer" className="bg-white border border-gray-200 hover:border-gray-300 text-gray-700 px-6 py-2.5 rounded-xl font-semibold text-sm text-center transition-all">
                Visit Website
              </a>
              )}
              {!f.isMember && (
                <Link href={`/claim/${f.id}`} className="bg-blue-50 border border-blue-200 hover:border-blue-400 text-blue-700 px-6 py-2.5 rounded-xl font-semibold text-sm text-center transition-all flex items-center justify-center gap-1.5">
                  <BadgeCheck size={14} /> Claim this Listing
                </Link>
              )}
              <div className="flex justify-center pt-1">
                <WishlistButton franchiseId={f.id} size="md" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Sourced disclaimer ────────────────────────────────────────────────── */}
      {f.sourced && (
        <div className="border-b border-amber-200 bg-amber-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 text-xs text-amber-800">
            <p className="font-bold mb-1">About this listing</p>
            <p className="leading-relaxed">
              These details come from{' '}
              <a href={f.sourceListingUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-900">{f.sourceSite}</a>.
              {' '}The brand has <strong>not</strong> checked them, so confirm every fee and figure with the brand before you rely on it.
              {' '}Is this your franchise?{' '}<Link href={`/claim/${f.id}`} className="font-bold underline">Claim this listing</Link>.
            </p>
          </div>
        </div>
      )}
      {!f.sourced && (
        <div className="border-b border-gray-100 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 text-xs text-gray-600">
            {f.isVerified
              ? <><BadgeCheck size={13} className="inline -mt-0.5 mr-1 text-green-600" /><strong>Verified:</strong> the brand runs this page and is responsible for what it says.</>
              : <>The brand hasn&apos;t confirmed these details yet.</>}
            {' '}Always read the Franchise Disclosure Document before you pay anything.
          </div>
        </div>
      )}

      {/* ── Main content ──────────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Left column */}
          <div className="lg:col-span-2 space-y-7">

            {/* About */}
            <section className="bg-white rounded-2xl border border-gray-200 p-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <span className="w-1 h-6 rounded-full bg-red-600 inline-block" />
                  About {f.name}
                </h2>
              </div>
              {f.longDescription.split('\n\n').map((para, i) => (
                <p key={i} className="text-gray-600 text-sm leading-relaxed mb-3 last:mb-0">{para}</p>
              ))}
            </section>

            {/* Media */}
            {hasMedia && (
            <section className="bg-white rounded-2xl border border-gray-200 p-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <span className="w-1 h-6 rounded-full bg-amber-500 inline-block" />
                  Photos &amp; Videos
                </h2>
              </div>
              {embedUrl && (
                <div className="rounded-xl overflow-hidden aspect-video mb-4 bg-gray-900">
                  <iframe src={embedUrl} title="Franchise video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="w-full h-full" />
                </div>
              )}
              {f.videoUrl && !embedUrl && (
                <a href={f.videoUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 mb-4 text-sm text-blue-600 hover:underline">
                  <Video size={15} /> Watch brand video →
                </a>
              )}
              {(f.mediaImages?.length ?? 0) > 0 && (
                <div className={`grid gap-3 ${(f.mediaImages?.length ?? 0) === 1 ? 'grid-cols-1' : (f.mediaImages?.length ?? 0) === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {(f.mediaImages ?? []).map((src, i) => (
                    <div key={i} className="aspect-video rounded-xl overflow-hidden bg-gray-100">
                      <img src={src} alt={`Gallery photo ${i + 1}`} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                    </div>
                  ))}
                </div>
              )}
            </section>
            )}

            {/* Highlights */}
            {f.highlights.length > 0 && (
            <section className="bg-white rounded-2xl border border-gray-200 p-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <span className="w-1 h-6 rounded-full bg-green-500 inline-block" />
                  Franchise Highlights
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(f.highlights ?? []).map((h, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-green-50 rounded-xl border border-green-100">
                    <span className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center shrink-0 mt-0.5"><span className="text-white text-xs font-bold">✓</span></span>
                    <span className="text-sm text-gray-700 font-medium">{h}</span>
                  </div>
                ))}
              </div>
            </section>
            )}

            {/* Ideal Candidate */}
            {f.idealCandidate.length > 0 && (
            <section className="bg-white rounded-2xl border border-gray-200 p-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <span className="w-1 h-6 rounded-full bg-blue-500 inline-block" />
                  Ideal Franchisee Profile
                </h2>
              </div>
              <ul className="space-y-3">
                {(f.idealCandidate ?? []).map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                      <span className="text-blue-600 font-black text-xs">{i + 1}</span>
                    </div>
                    <span className="text-sm text-gray-700">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
            )}

            {/* Training & Support */}
            {(f.trainingWeeks > 0 || f.supportOffered.length > 0) && (
            <section className="bg-white rounded-2xl border border-gray-200 p-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <span className="w-1 h-6 rounded-full bg-purple-500 inline-block" />
                  Training &amp; Support
                </h2>
              </div>
              {f.trainingWeeks > 0 && (
              <div className="flex items-center gap-3 bg-purple-50 border border-purple-100 rounded-xl p-4 mb-4">
                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                  <Calendar size={22} className="text-purple-600" />
                </div>
                <div>
                  <div className="font-bold text-gray-900">{f.trainingWeeks} {f.trainingWeeks === 1 ? 'week' : 'weeks'} of training</div>
                  <div className="text-xs text-gray-500">Before you open</div>
                </div>
              </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(f.supportOffered ?? []).map((s, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-gray-600">
                    <BadgeCheck size={15} className="text-purple-500 shrink-0" />{s}
                  </div>
                ))}
              </div>
            </section>
            )}

            {/* FAQ */}
            {(f.faqs?.length ?? 0) > 0 && (
              <section className="bg-white rounded-2xl border border-gray-200 p-7">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                    <span className="w-1 h-6 rounded-full bg-orange-500 inline-block" />
                    Frequently Asked Questions
                  </h2>
                </div>
                <div className="space-y-3">
                  {(f.faqs ?? []).map((faq, i) => (
                    <details key={i} className="group border border-gray-200 rounded-xl">
                      <summary className="flex items-center justify-between px-4 py-3.5 cursor-pointer font-semibold text-sm text-gray-900 hover:text-red-600 transition-colors">
                        {faq.q}
                        <span className="text-gray-400 group-open:rotate-180 transition-transform text-lg shrink-0 ml-2">▾</span>
                      </summary>
                      <div className="px-4 pb-4 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-3">{faq.a}</div>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right column — sidebar */}
          <div className="space-y-5">

            {/* Investment Summary */}
            <div className="bg-white rounded-2xl border-2 border-amber-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <DollarSign size={16} className="text-amber-600" />
                  <h3 className="font-black text-gray-900 text-base">Investment Summary</h3>
                </div>
              </div>
              <div className="space-y-3">
                {[
                  { label: 'Total investment', value: investmentLabel(f) },
                  { label: 'Franchise fee', value: f.financials.franchiseFee },
                  { label: 'Royalty', value: f.financials.royaltyRate },
                  { label: 'Marketing fund', value: f.financials.marketingFee },
                  { label: 'Average sales per location', value: f.financials.averageUnitVolume },
                  { label: 'Cash you need', value: f.financials.liquidCapitalRequired },
                  { label: 'Net worth you need', value: f.financials.netWorthRequired },
                ].map((row) => (
                  <div key={row.label} className="flex justify-between items-center gap-4 py-2.5 border-b border-gray-100 last:border-0">
                    <span className="text-sm text-gray-500">{row.label}</span>
                    <span className={known(row.value) ? 'font-bold text-gray-900 text-right' : 'text-sm text-gray-500 text-right'}>{known(row.value) ? row.value : ASK}</span>
                  </div>
                ))}
                {f.financials.royaltyNotes && <p className="text-xs text-gray-500">{f.financials.royaltyNotes}</p>}
              </div>
            </div>

            {/* Franchise Stats */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black text-gray-900 text-base">Franchise Stats</h3>
              </div>
              <div className="space-y-3">
                {[
                  { icon: <Building2 size={15} className="text-red-500" />, label: 'Canadian locations', value: locationsLabel(f.locations) },
                  { icon: <Calendar size={15} className="text-green-500" />, label: 'In business since', value: f.established > 0 ? String(f.established) : ASK },
                  { icon: <TrendingUp size={15} className="text-amber-500" />, label: 'Training', value: f.trainingWeeks > 0 ? `${f.trainingWeeks} weeks` : ASK },
                  { icon: <MapPin size={15} className="text-purple-500" />, label: 'Territory', value: known(f.territory) ? f.territory : ASK },
                  { icon: <MapPin size={15} className="text-blue-500" />, label: 'Opening in', value: f.regions?.length ? f.regions.join(', ') : ASK },
                ].map((stat) => (
                  <div key={stat.label} className="flex items-start justify-between gap-4 py-2 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-2 text-sm text-gray-500 shrink-0">{stat.icon}{stat.label}</div>
                    <span className="font-semibold text-gray-900 text-sm text-right">{stat.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Contact */}
            <div className="bg-gradient-to-br from-red-600 to-red-800 rounded-2xl p-5 text-white">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-black text-base text-white">Ready to Learn More?</h3>
              </div>
              <p className="text-red-100 text-xs mb-4 leading-relaxed">{f.isMember ? `Your enquiry goes straight to ${f.name}.` : `${f.name} hasn\u2019t joined yet. We keep your enquiry safe and invite the brand to pick it up.`}</p>
              <div className="space-y-2.5 mb-4">
                {f.website && (
                  <a href={f.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-red-100 hover:text-white transition-colors"><Globe size={14} />{f.website.replace('https://', '')}</a>
                )}
              </div>
              <ClientLeadSection franchiseId={f.id} franchiseName={f.name} isMember={!!f.isMember} />
            </div>

            {/* Arthur Wishart */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="flex items-start gap-2 mb-2">
                <span className="text-base">⚖️</span>
                <h4 className="font-bold text-amber-900 text-xs">Arthur Wishart Act Protection</h4>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed mb-2">As an Ontario franchise buyer, you are protected by the <strong>Arthur Wishart Act (Franchise Disclosure), 2000</strong>. Franchisors must provide a complete FDD at least <strong>14 days</strong> before signing any agreement or paying any money.</p>
              <a href="/resources#arthur-wishart" className="text-[11px] text-amber-700 hover:underline font-medium">Learn about your legal rights →</a>
            </div>

            {/* Advertising billboard */}
            <Billboard slot="listing-sidebar" />

            {/* Compare */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-xs text-gray-500 mb-2">Want to compare this brand to others?</p>
              <a href={`/compare?ids=${f.id}`} className="block text-center border-2 border-gray-200 hover:border-red-400 text-gray-700 hover:text-red-600 font-semibold text-sm py-2 rounded-xl transition-all">Compare Franchises →</a>
            </div>

            {/* Legal Disclaimer */}
            <div className="bg-gray-50 rounded-xl border border-gray-200 p-4 space-y-2.5">
              <p className="text-[11px] text-gray-500 font-semibold uppercase tracking-wider">Legal Disclaimer</p>
              <p className="text-[11px] text-gray-400 leading-relaxed">All financial figures are estimates. Actual investment costs, royalties, and revenues will vary. Past performance does not guarantee future results.</p>
              <p className="text-[11px] text-gray-400 leading-relaxed">FranchiseOntario.com is an independent directory and is not affiliated with any franchisor listed on this site.</p>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                {f.sourced ? 'This listing was aggregated from third-party public sources. Use this information at your own risk.' : 'The accuracy of information is the responsibility of the franchisor who submitted it.'}
              </p>
              <p className="text-[11px] text-gray-400 leading-relaxed">Always review the official FDD and consult a qualified franchise lawyer. <a href="/privacy" className="underline hover:text-gray-600">Privacy Policy</a> · <a href="/terms" className="underline hover:text-gray-600">Terms</a></p>
            </div>
          </div>
        </div>
      </div>

      {/* Related + Recently Viewed */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <RelatedListings franchise={f} related={related} />
        <RecentlyViewed excludeId={f.id} />
      </div>
    </div>
  )
}
