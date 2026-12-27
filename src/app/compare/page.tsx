import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Crown } from 'lucide-react'
import type { Franchise } from '@/data/categories'
import { ASK, investmentLabel, known, locationsLabel } from '@/data/clean'
import { getListing } from '@/lib/server/listings'

export const dynamic = 'force-dynamic'

const fact = (v: string | undefined) => (known(v) ? v : ASK)

const rows: { label: string; key: (f: Franchise) => ReactNode; highlight?: boolean }[] = [
  { label: 'Category', key: (f) => f.category },
  { label: 'Established', key: (f) => (f.established > 0 ? String(f.established) : ASK) },
  { label: 'Canadian Locations', key: (f) => locationsLabel(f.locations), highlight: true },
  { label: 'Franchise Fee', key: (f) => fact(f.financials.franchiseFee), highlight: true },
  { label: 'Total Investment', key: (f) => investmentLabel(f), highlight: true },
  { label: 'Royalty Rate', key: (f) => fact(f.financials.royaltyRate) },
  { label: 'Marketing Fee', key: (f) => fact(f.financials.marketingFee) },
  { label: 'Average Sales per Location', key: (f) => fact(f.financials.averageUnitVolume), highlight: true },
  { label: 'Liquid Capital Req.', key: (f) => fact(f.financials.liquidCapitalRequired) },
  { label: 'Net Worth Req.', key: (f) => fact(f.financials.netWorthRequired) },
  { label: 'Training Duration', key: (f) => (f.trainingWeeks > 0 ? `${f.trainingWeeks} weeks` : ASK) },
  { label: 'Territory', key: (f) => fact(f.territory) },
  { label: 'Parent Company', key: (f) => fact(f.parent) },
]

function CompareTable({ franchiseList }: { franchiseList: Franchise[] }) {
  const cols = franchiseList.length

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        {/* Header row */}
        <thead>
          <tr>
            <th className="text-left py-3 pr-4 text-xs font-semibold text-gray-400 uppercase tracking-widest w-40 bg-gray-50 rounded-tl-xl pl-4">Criteria</th>
            {franchiseList.map((f) => (
              <th key={f.id} className="text-center py-4 px-4 bg-white border border-gray-200 first:border-l-0">
                <div className="flex flex-col items-center gap-2">
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center text-sm font-black shadow"
                    style={{ background: f.logoBg, color: f.logoColor }}
                  >
                    {f.logoInitials}
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 text-sm leading-snug">{f.name}</div>
                    <div className="text-[10px] text-gray-400">{f.category}</div>
                  </div>
                  {f.tier === 'enterprise' && (
                    <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 text-[9px] font-bold px-2 py-0.5 rounded-full">
                      <Crown size={8} /> ENTERPRISE
                    </span>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={row.label} className={ri % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
              <td className={`py-3 pl-4 pr-4 text-xs font-semibold text-gray-500 ${row.highlight ? 'text-gray-700' : ''}`}>
                {row.label}
              </td>
              {franchiseList.map((f) => {
                const value = row.key(f)
                return (
                  <td
                    key={f.id}
                    className={`py-3 px-4 text-center text-sm border-l border-gray-100 ${row.highlight ? 'font-bold text-gray-900' : 'text-gray-600'}`}
                  >
                    {value}
                  </td>
                )
              })}
            </tr>
          ))}

          {/* Highlights section */}
          <tr className="bg-red-50">
            <td className="py-3 pl-4 pr-4 text-xs font-semibold text-red-700">Key Highlights</td>
            {franchiseList.map((f) => (
              <td key={f.id} className="py-3 px-4 border-l border-red-100 align-top">
                <ul className="space-y-1">
                  {f.highlights.slice(0, 3).map((h, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-xs text-gray-700">
                      <CheckCircle2 size={11} className="text-green-500 shrink-0 mt-0.5" />
                      {h}
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>

          {/* CTA row */}
          <tr className="bg-gray-50 border-t border-gray-200">
            <td className="py-4 pl-4 pr-4 text-xs font-semibold text-gray-500">Actions</td>
            {franchiseList.map((f) => (
              <td key={f.id} className="py-4 px-4 border-l border-gray-100 text-center">
                <div className="flex flex-col gap-2">
                  <Link
                    href={`/directory/${f.id}`}
                    className="block bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2 rounded-lg transition-colors"
                  >
                    View Profile
                  </Link>
                  <Link
                    href={`/directory/${f.id}#enquire`}
                    className="block border border-gray-200 text-gray-600 hover:border-red-400 hover:text-red-600 text-xs font-semibold py-2 rounded-lg transition-colors"
                  >
                    Request Info
                  </Link>
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export default async function ComparePage({ searchParams }: { searchParams: { ids?: string | string[] } }) {
  const raw = Array.isArray(searchParams.ids) ? searchParams.ids[0] : searchParams.ids
  const ids = Array.from(new Set((raw ?? '').split(',').filter(Boolean))).slice(0, 3)
  const franchiseList = (await Promise.all(ids.map((id) => getListing(id)))).filter((f): f is Franchise => !!f)

  if (franchiseList.length < 2) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="text-5xl mb-4">📊</div>
          <h1 className="text-2xl font-black text-gray-900 mb-3">Compare Franchises</h1>
          <p className="text-gray-500 text-sm mb-6">
            Select 2 or 3 franchises from the directory to compare them side by side on key financial metrics and terms.
          </p>
          <Link href="/directory" className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-xl text-sm font-bold inline-block">
            Go to Directory →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link href="/directory" className="inline-flex items-center gap-1.5 text-gray-400 hover:text-red-600 text-sm mb-4 transition-colors">
            <ArrowLeft size={14} /> Back to Directory
          </Link>
          <p className="section-label mb-2">Side-by-Side Comparison</p>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-1">
            Franchise Comparison
          </h1>
          <p className="text-gray-500 text-sm">
            Comparing {franchiseList.length} Ontario franchise opportunities side by side
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <CompareTable franchiseList={franchiseList} />
        </div>

        {/* Arthur Wishart Note */}
        <div className="mt-6 bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
          <strong>⚖️ Ontario Buyer Protection:</strong> All franchises listed are subject to Ontario's Arthur Wishart Act (Franchise Disclosure), 2000. Franchisors must provide a Franchise Disclosure Document (FDD) at least 14 days before signing. Always engage an Ontario franchise lawyer before signing any agreement.{' '}
          <Link href="/resources#arthur-wishart" className="underline font-medium">Learn more →</Link>
        </div>

        {/* Back CTA */}
        <div className="mt-6 text-center">
          <Link href="/directory" className="text-sm text-red-600 hover:underline font-medium">
            ← Add or change franchises to compare
          </Link>
        </div>
      </div>
    </div>
  )
}
