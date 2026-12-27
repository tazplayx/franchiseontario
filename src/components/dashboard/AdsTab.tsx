'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Area, Field, Notice, send, Submit } from '@/components/ui/form'
import { AD_DURATIONS, formatCad, getAdSlot, priceFor, type AdSlot } from '@/lib/ad-slots'
import type { BrandSession } from '@/lib/brand-session'
import { shrinkImage } from '@/lib/shrink-image'

interface Campaign {
  id: string; slotId: string; weeks: number; title: string; amountCents: number; status: string
  startAt: string | null; endAt: string | null; impressions: number; clicks: number
}

const EMPTY = { slotId: '', weeks: 1, title: '', body: '', imageUrl: '', ctaUrl: '', ctaLabel: 'Learn more' }

function stateOf(c: Campaign): [string, string] {
  if (c.status === 'pending_payment') return ['Payment not finished', 'bg-gray-100 text-gray-700']
  if (c.status === 'pending_review') return ['Being reviewed', 'bg-amber-100 text-amber-800']
  if (c.status === 'rejected') return ['Not approved, refunded', 'bg-red-100 text-red-800']
  if (c.status === 'active' && c.endAt && new Date(c.endAt).getTime() > Date.now()) return ['Live', 'bg-green-100 text-green-800']
  return ['Finished', 'bg-gray-100 text-gray-700']
}

/** Book an ad space, pay through Stripe, and see how each ad does. */
export default function AdsTab({ session }: { session: BrandSession }) {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null)
  const [slots, setSlots] = useState<(AdSlot & { free: number })[]>([])
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    const r = await send<{ campaigns: Campaign[]; slots: (AdSlot & { free: number })[] }>('/api/franchisor/ads', undefined, 'GET')
    if (!r.ok) return setError(r.data.error ?? '')
    setCampaigns(r.data.campaigns); setSlots(r.data.slots)
    setForm((f) => ({ ...f, slotId: f.slotId || r.data.slots.find((s) => s.free > 0)?.id || '' }))
  }, [])
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    void load()
    if (q.get('ad_cancelled')) setNotice('Payment cancelled. You haven\'t been charged.')
    if (q.get('ad_paid')) {
      setNotice('Payment received. We\'ll review your ad and email you when it goes live. Your weeks start then.')
      const t = [3000, 9000].map((ms) => setTimeout(load, ms))
      return () => t.forEach(clearTimeout)
    }
  }, [load])

  const slot = slots.find((s) => s.id === form.slotId)
  const put = (p: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...p }))

  async function picture(file?: File) {
    if (!file) return
    setError('')
    try { put({ imageUrl: await shrinkImage(file, 1000) }) } catch (e) { setError((e as Error).message) }
  }
  async function book(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const r = await send<{ url?: string }>('/api/franchisor/ads', form)
    if (r.ok && r.data.url) return window.location.assign(r.data.url)
    setBusy(false); setError(r.data.error ?? '')
  }

  if (!campaigns) return error ? <Notice>{error}</Notice> : <p className="text-sm text-gray-500">Loading…</p>

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900">Advertising</h2>
        <p className="text-sm text-gray-600">Show your brand on the busiest pages. Every ad is labelled as one.</p>
      </div>
      {notice && <Notice kind="info">{notice}</Notice>}
      {error && <Notice>{error}</Notice>}

      {session.status !== 'active' ? <Notice kind="info">You can book an ad once we&apos;ve confirmed you work for the brand.</Notice>
        : slots.length === 0 ? <Notice kind="info">No ad spaces are open right now.</Notice> : (
        <form onSubmit={book} className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-6">
          <fieldset>
            <legend className="font-bold text-gray-900 mb-2">Where it shows</legend>
            <div className="grid sm:grid-cols-2 gap-3">
              {slots.map((s) => (
                <label key={s.id} className={`rounded-xl border-2 p-4 ${s.free < 1 ? 'opacity-60' : 'cursor-pointer'} ${form.slotId === s.id ? 'border-red-500 bg-red-50' : 'border-gray-200'} focus-within:ring-2 focus-within:ring-red-200`}>
                  <input type="radio" name="slot" className="sr-only" disabled={s.free < 1} checked={form.slotId === s.id} onChange={() => put({ slotId: s.id })} />
                  <span className="block font-semibold text-sm text-gray-900">{s.name}</span>
                  <span className="block text-xs text-gray-600 mt-0.5">{s.where}</span>
                  <span className="block text-xs text-gray-800 mt-2"><strong>{formatCad(s.weeklyCents)}</strong> a week. {s.free < 1 ? 'Fully booked.' : `${s.free} of ${s.capacity} places free.`}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-bold text-gray-900 mb-2">For how long</legend>
            <div className="flex flex-wrap gap-2">
              {AD_DURATIONS.map((d) => (
                <label key={d.weeks} className={`px-4 py-2 rounded-xl text-sm font-semibold border-2 cursor-pointer focus-within:ring-2 focus-within:ring-red-200 ${form.weeks === d.weeks ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-200 text-gray-700'}`}>
                  <input type="radio" name="weeks" className="sr-only" checked={form.weeks === d.weeks} onChange={() => put({ weeks: d.weeks })} />
                  {d.weeks} week{d.weeks > 1 ? 's' : ''}{d.discount > 0 && `, ${Math.round(d.discount * 100)}% off`}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="space-y-4">
            <legend className="font-bold text-gray-900 mb-2">Your ad</legend>
            <Field label="Headline" required maxLength={80} value={form.title} onChange={(e) => put({ title: e.target.value })} placeholder="Now franchising across Ontario" />
            <Area label="Message" required maxLength={220} rows={3} value={form.body} onChange={(e) => put({ body: e.target.value })} />
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Link" required type="url" pattern="https://.*" title="An address that starts with https://" value={form.ctaUrl} onChange={(e) => put({ ctaUrl: e.target.value })} placeholder="https://" />
              <Field label="Button text" maxLength={30} value={form.ctaLabel} onChange={(e) => put({ ctaLabel: e.target.value })} />
            </div>
            <div className="flex items-center gap-4">
              {form.imageUrl && <img src={form.imageUrl} alt="Your ad picture" className="h-20 w-32 object-cover rounded-xl border border-gray-200" />}
              <label className="border border-gray-300 rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer hover:border-gray-500 focus-within:ring-2 focus-within:ring-red-200">
                {form.imageUrl ? 'Change picture' : 'Add a picture (optional)'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => { void picture(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {form.imageUrl && <button type="button" onClick={() => put({ imageUrl: '' })} className="text-sm text-gray-600 underline">Remove</button>}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-gray-100">
            <p className="text-sm text-gray-700">{slot ? <>Total <strong className="text-gray-900">{formatCad(priceFor(slot, form.weeks))} CAD</strong> plus any tax, paid once</> : 'Choose a place first'}</p>
            <Submit busy={busy} disabled={busy || !slot}>Go to payment</Submit>
          </div>
          <p className="text-xs text-gray-600">We check every ad against our <Link href="/terms" className="underline">terms</Link> before it shows. If we can&apos;t run yours, you get a full refund.</p>
        </form>
      )}

      {campaigns.length > 0 && (
        <div>
          <h3 className="font-black text-gray-900 mb-2">Your ads</h3>
          <ul className="space-y-3">
            {campaigns.map((c) => {
              const [label, look] = stateOf(c)
              const day = (d: string) => new Date(d).toLocaleDateString('en-CA', { day: 'numeric', month: 'short' })
              return (
                <li key={c.id} className="bg-white border border-gray-200 rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 break-words">{c.title}</p>
                      <p className="text-sm text-gray-600">{getAdSlot(c.slotId)?.name ?? c.slotId}, {c.weeks} week{c.weeks > 1 ? 's' : ''}, {formatCad(c.amountCents)}{c.startAt && c.endAt && `, ${day(c.startAt)} to ${day(c.endAt)}`}</p>
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${look}`}>{label}</span>
                  </div>
                  {c.startAt && <p className="text-sm text-gray-700 mt-3"><strong>{c.impressions.toLocaleString('en-CA')}</strong> views, <strong>{c.clicks.toLocaleString('en-CA')}</strong> clicks</p>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
