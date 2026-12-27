'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Notice, send } from '@/components/ui/form'

/** Loads one admin address, and runs changes against the API, reloading after each. */
export function useAdmin<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const r = await send<T>(url, undefined, 'GET')
    if (r.status === 401) return window.location.assign('/admin')
    if (r.ok) setData(r.data)
    else setError(r.data.error ?? '')
  }, [url])
  useEffect(() => { void load() }, [load])

  const act = async (key: string, to: string, body: unknown, method = 'PATCH', done = '') => {
    setBusy(key); setError(''); setNote('')
    const r = await send<Record<string, unknown> & { message?: string }>(to, body, method)
    if (r.ok) { setNote(r.data.message ?? done); await load() } else setError(r.data.error ?? r.data.message ?? '')
    setBusy('')
    return r
  }
  return { data, error, note, busy, act, load }
}

export function AdminPage({ title, intro, state, children, tools }: { title: string; intro?: ReactNode; state: { data: unknown; error: string; note: string }; children: ReactNode; tools?: ReactNode }) {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-gray-900">{title}</h1>
          {intro && <p className="text-sm text-gray-600 mt-0.5">{intro}</p>}
        </div>
        {tools}
      </div>
      {state.error && <Notice>{state.error}</Notice>}
      {state.note && <Notice kind="ok">{state.note}</Notice>}
      {state.data ? children : !state.error && <p className="text-sm text-gray-600">Loading…</p>}
    </div>
  )
}

const LOOKS = {
  main: 'bg-red-600 hover:bg-red-700 text-white border-red-600',
  plain: 'bg-white hover:border-gray-500 text-gray-800 border-gray-300',
}
export function Act({ look = 'plain', ...rest }: { look?: keyof typeof LOOKS } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} className={`border rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50 ${LOOKS[look]}`} />
}

export function Tag({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'green' | 'amber' | 'red' }) {
  const c = { gray: 'bg-gray-100 text-gray-700', green: 'bg-green-100 text-green-800', amber: 'bg-amber-100 text-amber-800', red: 'bg-red-100 text-red-800' }[tone]
  return <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-full ${c}`}>{children}</span>
}

export function List({ empty, children }: { empty: string; children: ReactNode[] }) {
  if (!children.length) return <p className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-600">{empty}</p>
  return <ul className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">{children}</ul>
}

export function Row({ title, lines, tags, children }: { title: ReactNode; lines: ReactNode[]; tags?: ReactNode; children?: ReactNode }) {
  return (
    <li className="p-4 sm:p-5 flex flex-col md:flex-row md:items-start gap-3 md:justify-between">
      <div className="min-w-0 break-words">
        <p className="font-bold text-gray-900 flex flex-wrap items-center gap-2">{title}{tags}</p>
        {lines.filter(Boolean).map((l, i) => <p key={i} className="text-sm text-gray-600 mt-0.5 whitespace-pre-wrap">{l}</p>)}
      </div>
      {children && <div className="flex flex-wrap gap-2 shrink-0">{children}</div>}
    </li>
  )
}

export function Search({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input type="search" aria-label="Search" placeholder="Search" value={value} onChange={(e) => onChange(e.target.value)} className="border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white" />
}

export function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[] }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white">
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )
}

export const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
export const has = (q: string, ...fields: (string | null | undefined)[]) => !q.trim() || fields.some((f) => f?.toLowerCase().includes(q.trim().toLowerCase()))
export const STAGE_NAMES: Record<string, string> = { new: 'New', contacted: 'Contacted', qualified: 'Good fit', meeting_scheduled: 'Meeting booked', proposal_sent: 'Documents sent', closed_won: 'Signed', closed_lost: 'Not going ahead' }
