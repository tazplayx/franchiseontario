'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Inbox, Lock, Mail, Phone } from 'lucide-react'
import { Notice, send } from '@/components/ui/form'
import type { BrandSession } from '@/lib/brand-session'

interface Lead {
  id: string; submittedAt: string; city: string; investmentBudget: string; timeline: string
  status: string; read: boolean; unlocked: boolean; name: string; email: string; phone: string; message: string
}

const STAGES = [
  ['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Good fit'], ['meeting_scheduled', 'Meeting booked'],
  ['proposal_sent', 'Documents sent'], ['closed_won', 'Signed'], ['closed_lost', 'Not going ahead'],
] as const

const when = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' })

/** Stops a spreadsheet from running a buyer's text as a formula. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`

export default function LeadsTab({ session, onUnread }: { session: BrandSession; onUnread: (n: number) => void }) {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [price, setPrice] = useState(7500)
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    const r = await send<{ leads: Lead[]; leadPriceCents: number }>('/api/franchisor/leads', undefined, 'GET')
    if (!r.ok) return setError(r.data.error ?? '')
    setError(''); setLeads(r.data.leads); setPrice(r.data.leadPriceCents)
  }, [])

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    void load()
    if (q.get('lead_cancelled')) setNotice('Payment cancelled. You haven\'t been charged.')
    if (q.get('lead_unlocked')) {
      setNotice('Payment received. The buyer\'s details show here in a moment.')
      // Stripe tells the site a moment after the page opens
      const t = [2500, 7000, 15000].map((ms) => setTimeout(load, ms))
      return () => t.forEach(clearTimeout)
    }
  }, [load])

  useEffect(() => { if (leads) onUnread(leads.filter((l) => !l.read).length) }, [leads, onUnread])

  const change = async (id: string, patch: Partial<Pick<Lead, 'status' | 'read'>>) => {
    const before = leads
    setLeads((all) => all && all.map((l) => (l.id === id ? { ...l, ...patch } : l)))
    const r = await send(`/api/franchisor/leads/${encodeURIComponent(id)}`, patch, 'PATCH')
    if (!r.ok) { setLeads(before); setError(r.data.error ?? '') }
  }
  const unlock = async (id: string) => {
    setBusy(id); setError('')
    const r = await send<{ url?: string }>(`/api/franchisor/leads/${encodeURIComponent(id)}/unlock`, {})
    if (r.ok && r.data.url) return window.location.assign(r.data.url)
    setBusy(null)
    if (r.ok) void load()
    else setError(r.data.error ?? '')
  }
  const download = () => {
    const rows = (leads ?? []).filter((l) => l.unlocked)
    const csv = [['Date', 'Name', 'Email', 'Phone', 'City', 'Budget', 'Timeline', 'Stage', 'Message'], ...rows.map((l) => [when(l.submittedAt), l.name, l.email, l.phone, l.city, l.investmentBudget, l.timeline, STAGES.find((s) => s[0] === l.status)?.[1] ?? l.status, l.message])]
      .map((r) => r.map(cell).join(',')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `enquiries-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (!leads) return error ? <Notice>{error} <button onClick={load} className="font-bold underline">Try again</button></Notice> : <p className="text-sm text-gray-500">Loading your enquiries…</p>
  const locked = leads.filter((l) => !l.unlocked).length
  const shown = leads.filter((l) => filter === 'all' || l.status === filter)
  const dollars = `$${(price / 100).toLocaleString('en-CA')}`

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-gray-900">Enquiries</h2>
          <p className="text-sm text-gray-600">{leads.length === 0 ? `People who ask about ${session.franchiseName} show up here.` : `${leads.length} so far, ${leads.filter((l) => !l.read).length} unread.`}</p>
        </div>
        {leads.length > 0 && (
          <div className="flex gap-2">
            <select aria-label="Show stage" value={filter} onChange={(e) => setFilter(e.target.value)} className="border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white">
              <option value="all">All stages</option>
              {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {leads.some((l) => l.unlocked) && <button onClick={download} className="border border-gray-300 rounded-xl px-3 py-2 text-sm font-semibold hover:border-gray-500">Download</button>}
          </div>
        )}
      </div>
      {notice && <Notice kind="info">{notice}</Notice>}
      {error && <Notice>{error}</Notice>}
      {locked > 0 && (
        <Notice kind="info">
          {locked === 1 ? 'One enquiry is' : `${locked} enquiries are`} waiting to be opened. Open one for {dollars}, or <Link href="/dashboard?tab=billing" className="font-bold underline">have every enquiry included with Premium</Link>.
        </Notice>
      )}
      {leads.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <Inbox className="mx-auto text-gray-300 mb-3" size={32} />
          <p className="font-bold text-gray-900">No enquiries yet</p>
          <p className="text-sm text-gray-600 mt-1">A complete page gets more of them. <Link href="/dashboard?tab=listing" className="text-red-600 font-semibold underline">Finish your page</Link></p>
        </div>
      )}
      <ul className="space-y-3">
        {shown.map((l) => {
          const isOpen = open === l.id
          return (
            <li key={l.id} className={`bg-white border rounded-2xl ${l.read ? 'border-gray-200' : 'border-red-300'}`}>
              <button aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : l.id); if (!l.read) void change(l.id, { read: true }) }} className="w-full text-left p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block font-bold text-gray-900">{!l.read && <span className="sr-only">Unread. </span>}{l.name}</span>
                  <span className="block text-sm text-gray-600">{[l.city, l.investmentBudget, l.timeline].filter(Boolean).join(' · ') || 'No extra details'}</span>
                </span>
                <span className="text-xs text-gray-500">{when(l.submittedAt)}</span>
              </button>
              {isOpen && (
                <div className="px-4 sm:px-5 pb-5 border-t border-gray-100 pt-4 space-y-4">
                  {l.unlocked ? (
                    <>
                      <div className="flex flex-wrap gap-3 text-sm font-semibold">
                        <a href={`mailto:${l.email}`} className="inline-flex items-center gap-2 text-red-600 hover:underline break-all"><Mail size={14} />{l.email}</a>
                        {l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 text-red-600 hover:underline"><Phone size={14} />{l.phone}</a>}
                      </div>
                      {l.message && <p className="text-sm text-gray-700 whitespace-pre-wrap break-words bg-gray-50 rounded-xl p-4">{l.message}</p>}
                    </>
                  ) : (
                    <div className="bg-gray-50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-gray-700 flex items-center gap-2"><Lock size={14} /> Name, email, phone and message are locked.</p>
                      <button disabled={busy === l.id} onClick={() => unlock(l.id)} className="bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold px-4 py-2.5 rounded-xl">{busy === l.id ? 'Opening payment…' : `Open for ${dollars}`}</button>
                    </div>
                  )}
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    Stage
                    <select value={l.status} onChange={(e) => change(l.id, { status: e.target.value })} className="border border-gray-300 rounded-lg px-2 py-1.5 bg-white">
                      {STAGES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                  </label>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {leads.length > 0 && shown.length === 0 && <p className="text-sm text-gray-600">Nothing at this stage.</p>}
    </div>
  )
}
