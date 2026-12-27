'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Notice, send } from '@/components/ui/form'
import type { BrandSession } from '@/lib/brand-session'

const PLANS = [
  { id: 'basic', name: 'Basic', price: 'Free', points: ['Your page in the directory', 'Told when a buyer enquires', '$75 to open an enquiry'] },
  { id: 'premium', name: 'Premium', price: '$79 a month', points: ['Every enquiry included', 'Buyer\'s details emailed to you', 'Placed above free listings'] },
  { id: 'enterprise', name: 'Enterprise', price: '$199 a month', points: ['Everything in Premium', 'Placed first in the directory', 'Dedicated account manager'] },
]
const NAMES: Record<string, string> = { basic: 'Basic', premium: 'Premium', enterprise: 'Enterprise', feature_spotlight: 'Homepage Spotlight' }

interface Plan { plan: string; status: string; currentPeriodEnd: string | null }
interface Invoice { id: string; number: string | null; created: number; amount_paid: number; currency: string; status: string; hosted_invoice_url: string | null }

export default function BillingTab({ session, onTier }: { session: BrandSession; onTier: (t: BrandSession['tier']) => void }) {
  const [tier, setTier] = useState<string>(session.tier)
  const [plans, setPlans] = useState<Plan[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<{ kind: 'ok' | 'info'; text: string } | null>(null)
  const [wanted, setWanted] = useState('')

  const load = useCallback(async () => {
    const [s, i] = await Promise.all([
      send<{ tier: BrandSession['tier']; plans: Plan[] }>('/api/stripe/subscription-status', {}),
      send<{ invoices: Invoice[] }>('/api/stripe/invoices', undefined, 'GET'),
    ])
    if (s.ok) { setTier(s.data.tier); setPlans(s.data.plans); onTier(s.data.tier) } else setError(s.data.error ?? '')
    if (i.ok) setInvoices(i.data.invoices)
  }, [onTier])

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    void load()
    setWanted(q.get('plan') ?? '')
    if (q.get('upgrade_cancelled')) setNotice({ kind: 'info', text: 'Payment cancelled. You haven\'t been charged.' })
    if (q.get('upgrade_success')) {
      setNotice({ kind: 'ok', text: 'Thank you. Your plan shows below as soon as the payment is confirmed.' })
      const t = [3000, 9000].map((ms) => setTimeout(load, ms))
      return () => t.forEach(clearTimeout)
    }
  }, [load])

  async function go(url: string, body: unknown, key: string) {
    setBusy(key); setError('')
    const r = await send<{ url?: string }>(url, body)
    if (r.ok && r.data.url) return window.location.assign(r.data.url)
    setBusy(null); setError(r.data.error ?? '')
  }

  const late = plans.some((p) => p.status === 'past_due')
  const spotlight = plans.some((p) => p.plan === 'feature_spotlight')
  const canBuy = session.status === 'active'
  const paying = plans.length > 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-gray-900">Plan and billing</h2>
          <p className="text-sm text-gray-600">You&apos;re on {NAMES[tier] ?? tier}. All prices are in Canadian dollars.</p>
        </div>
        {paying && <button disabled={!!busy} onClick={() => go('/api/stripe/portal', {}, 'portal')} className="border border-gray-300 rounded-xl px-4 py-2.5 text-sm font-semibold hover:border-gray-500 disabled:opacity-60">{busy === 'portal' ? 'Opening…' : 'Change card or cancel'}</button>}
      </div>
      {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
      {error && <Notice>{error}</Notice>}
      {late && <Notice>Your last payment didn&apos;t go through. Please update your card to keep your plan.</Notice>}
      {!canBuy && <Notice kind="info">You can choose a paid plan once we&apos;ve confirmed you work for the brand.</Notice>}

      <div className="grid md:grid-cols-3 gap-4">
        {PLANS.map((p) => {
          const mine = tier === p.id
          return (
            <div key={p.id} className={`bg-white border-2 rounded-2xl p-5 flex flex-col ${mine ? 'border-green-500' : wanted === p.id ? 'border-red-500' : 'border-gray-200'}`}>
              <p className="font-black text-gray-900">{p.name}</p>
              <p className="font-black text-red-600 mb-3">{p.price}</p>
              <ul className="space-y-1.5 text-sm text-gray-700 mb-5 flex-1">
                {p.points.map((x) => <li key={x} className="flex gap-2"><Check size={14} className="text-green-600 shrink-0 mt-0.5" />{x}</li>)}
              </ul>
              {mine
                ? <p className="text-sm font-bold text-green-700 text-center py-2.5">Your plan</p>
                : p.id === 'basic'
                  ? <p className="text-xs text-gray-600 text-center py-2.5">Cancel your plan to go back to Basic</p>
                  : <button disabled={!!busy || !canBuy} onClick={() => go('/api/stripe/checkout', { plan: p.id }, p.id)} className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-sm py-2.5 rounded-xl">{busy === p.id ? 'Opening payment…' : tier === 'basic' ? `Choose ${p.name}` : `Switch to ${p.name}`}</button>}
            </div>
          )
        })}
      </div>

      <div className={`bg-white border-2 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 ${spotlight ? 'border-green-500' : 'border-gray-200'}`}>
        <div>
          <p className="font-black text-gray-900">Homepage Spotlight <span className="text-red-600">$14.99 a week</span></p>
          <p className="text-sm text-gray-700">Your brand in the featured row on the homepage, on top of any plan.</p>
        </div>
        {spotlight ? <p className="text-sm font-bold text-green-700">On</p>
          : <button disabled={!!busy || !canBuy} onClick={() => go('/api/stripe/checkout', { plan: 'feature_spotlight' }, 'spot')} className="border border-gray-300 rounded-xl px-4 py-2.5 text-sm font-bold hover:border-gray-500 disabled:opacity-50">{busy === 'spot' ? 'Opening payment…' : 'Add it'}</button>}
      </div>

      {plans.some((p) => p.currentPeriodEnd) && (
        <ul className="text-sm text-gray-700 space-y-1">
          {plans.filter((p) => p.currentPeriodEnd).map((p) => <li key={p.plan}>{NAMES[p.plan] ?? p.plan}: paid until {new Date(p.currentPeriodEnd!).toLocaleDateString('en-CA', { day: 'numeric', month: 'long', year: 'numeric' })}</li>)}
        </ul>
      )}

      {invoices.length > 0 && (
        <div>
          <h3 className="font-black text-gray-900 mb-2">Invoices</h3>
          <ul className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
            {invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span className="text-gray-700">{new Date(i.created * 1000).toLocaleDateString('en-CA')}</span>
                <span className="font-semibold text-gray-900">${(i.amount_paid / 100).toFixed(2)} {i.currency.toUpperCase()}</span>
                {i.hosted_invoice_url && <a href={i.hosted_invoice_url} target="_blank" rel="noopener noreferrer" className="text-red-600 font-semibold hover:underline">Open</a>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
