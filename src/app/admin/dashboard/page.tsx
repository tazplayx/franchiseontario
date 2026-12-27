'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { day } from '@/components/admin/kit'
import { Notice, send } from '@/components/ui/form'
import { formatCad } from '@/lib/ad-slots'

interface Rows {
  leads: { id: string; franchiseName: string; name: string; submittedAt: string }[]
  claims: { status: string }[]; listings: { status: string }[]; tickets: { status: string }[]
  accounts: { status: string; paying: string[] }[]
  ads: { revenueCents: number; campaigns: { status: string }[] }
  brands: { invitesOn: boolean; mailingAddressSet: boolean; brands: { waiting: number; email: string }[] }
}
const SOURCES: Record<keyof Rows, string> = {
  leads: '/api/admin/leads', claims: '/api/claims', listings: '/api/admin/listings', tickets: '/api/tickets',
  accounts: '/api/admin/accounts', ads: '/api/admin/ads', brands: '/api/admin/brands',
}

export default function AdminOverview() {
  const [d, setD] = useState<Partial<Rows>>({})
  const [failed, setFailed] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    Promise.all((Object.keys(SOURCES) as (keyof Rows)[]).map(async (k) => {
      const r = await send(SOURCES[k], undefined, 'GET')
      if (r.status === 401) window.location.assign('/admin')
      if (r.ok) setD((x) => ({ ...x, [k]: r.data }))
      else setFailed((n) => n + 1)
    })).then(() => setReady(true))
  }, [])

  const n = (rows: { status: string }[] | undefined, status: string) => rows?.filter((r) => r.status === status).length ?? 0
  const todo = [
    [n(d.claims, 'pending'), 'claims to check', '/admin/claims'], [n(d.listings, 'pending'), 'new listings to approve', '/admin/franchises'],
    [n(d.ads?.campaigns, 'pending_review'), 'ads to approve', '/admin/ads'], [n(d.tickets, 'Open'), 'open messages', '/admin/tickets'],
    [d.brands?.brands.filter((b) => !b.email).length ?? 0, 'brands with enquiries and no contact address', '/admin/brands'],
  ].filter(([c]) => c) as [number, string, string][]
  const week = Date.now() - 7 * 86400000
  const facts = [
    ['Enquiries in 7 days', d.leads?.filter((l) => Date.parse(l.submittedAt) > week).length],
    ['Enquiries in total', d.leads?.length], ['Active brand accounts', d.accounts && n(d.accounts, 'active')],
    ['Paying brands', d.accounts?.filter((a) => a.paying.length).length], ['Ad sales', d.ads && formatCad(d.ads.revenueCents)],
  ] as const

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-black text-gray-900">Overview</h1>
      {failed > 0 && <Notice>Some figures couldn&apos;t load, so what you see here may be incomplete.</Notice>}
      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="font-black text-gray-900 mb-2">Needs you</h2>
        {!ready ? <p className="text-sm text-gray-600">Loading…</p> : todo.length === 0 ? <p className="text-sm text-gray-600">Nothing right now.</p> : (
          <ul className="space-y-1.5">{todo.map(([c, text, href]) => <li key={href}><Link href={href} className="text-sm text-red-700 font-semibold hover:underline">{c} {text}</Link></li>)}</ul>
        )}
      </section>
      <dl className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {facts.map(([label, value]) => <div key={label} className="bg-white border border-gray-200 rounded-2xl p-4"><dt className="text-xs text-gray-600">{label}</dt><dd className="text-2xl font-black text-gray-900">{value ?? '–'}</dd></div>)}
      </dl>
      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="font-black text-gray-900 mb-2">Latest enquiries</h2>
        {!d.leads?.length ? <p className="text-sm text-gray-600">None yet.</p> : (
          <ul className="divide-y divide-gray-100">{d.leads.slice(0, 8).map((l) => <li key={l.id} className="py-2 text-sm flex justify-between gap-3"><span><strong>{l.name}</strong>, for {l.franchiseName}</span><span className="text-gray-600 shrink-0">{day(l.submittedAt)}</span></li>)}</ul>
        )}
      </section>
    </div>
  )
}
