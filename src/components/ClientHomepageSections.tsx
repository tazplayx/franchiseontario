/** Homepage rows of listings. Built on the server, so members' pages and hidden listings are always right. */
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getListingCards } from '@/lib/server/listings'
import FranchiseCard from '@/components/FranchiseCard'

// ── Featured Spotlight ─────────────────────────────────────────────────────────
export async function ClientFeaturedSpotlight() {
  const featured = (await getListingCards()).filter((f) => f.isFeatured).slice(0, 8)

  return (
    <section className="py-16 bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-1 h-6 rounded-full bg-red-600" />
              <span className="text-xs font-bold text-red-600 uppercase tracking-widest">Featured This Week</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900">
              Spotlight Franchises
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Paid and hand-picked features.{' '}
              <Link href="/pricing#featured" className="text-red-600 hover:underline font-medium">
                add your listing for $14.99/week →
              </Link>
            </p>
          </div>
          <Link
            href="/directory"
            className="hidden sm:flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"
          >
            View All <ArrowRight size={14} />
          </Link>
        </div>

        {/* Featured cards */}
        {featured.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((franchise) => (
              <div key={franchise.id} className="featured-glow rounded-xl">
                <FranchiseCard franchise={franchise} />
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10 text-gray-400 text-sm">
            No featured listings at the moment.{' '}
            <Link href="/pricing#featured" className="text-red-600 hover:underline">
              Get featured →
            </Link>
          </div>
        )}

        {/* CTA strip */}
        <div className="mt-6 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-400 rounded-xl flex items-center justify-center text-white font-black text-lg">
              ⭐
            </div>
            <div>
              <p className="font-semibold text-gray-800 text-sm">Get your franchise featured on the homepage</p>
              <p className="text-xs text-gray-500">
                Rotating weekly feature spots — only <strong>$14.99/week</strong>
              </p>
            </div>
          </div>
          <Link href="/pricing#featured" className="btn-gold shrink-0 px-5 py-2 rounded-lg text-sm font-bold">
            Get Featured →
          </Link>
        </div>
      </div>
    </section>
  )
}

// ── Top Ranked ─────────────────────────────────────────────────────────────────
export async function ClientTopRanked() {
  const top = (await getListingCards()).sort((a, b) => a.rank - b.rank).slice(0, 6)

  return (
    <section className="py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-1 h-6 rounded-full bg-amber-500" />
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">Start here</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900">
              Franchises to Look At First
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Enterprise and Premium listings are paid plans and appear first
            </p>
          </div>
          <Link
            href="/directory"
            className="hidden sm:flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"
          >
            See all <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {top.map((franchise) => (
            <FranchiseCard key={franchise.id} franchise={franchise} />
          ))}
        </div>
      </div>
    </section>
  )
}
