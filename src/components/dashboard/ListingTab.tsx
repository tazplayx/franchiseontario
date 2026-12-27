'use client'

import { useEffect, useState } from 'react'
import { ExternalLink, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { Area, Choice, Field, Notice, send, Submit } from '@/components/ui/form'
import { categories, type Franchise } from '@/data/categories'
import { known } from '@/data/clean'
import type { BrandSession } from '@/lib/brand-session'
import { REGIONS } from '@/lib/regions'
import { shrinkImage } from '@/lib/shrink-image'

const MAX_PHOTOS = 6
const MONEY = [
  ['franchiseFee', 'Franchise fee', '$35,000'], ['royaltyRate', 'Royalty', '6% of sales'],
  ['marketingFee', 'Marketing fund', '2% of sales'], ['averageUnitVolume', 'Average sales per location', '$1.2M a year'],
  ['liquidCapitalRequired', 'Cash a buyer needs', '$150,000'], ['netWorthRequired', 'Net worth a buyer needs', '$400,000'],
] as const

interface Answer { listing: Franchise | null; status: string; ownerChecked: boolean; error?: string }

const lines = (a: string[] | undefined) => (a ?? []).join('\n')
const unlines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)
const num = (n: number | undefined) => (n ? String(n) : '')
const digits = (s: string) => Number(s.replace(/[^\d.]/g, '')) || 0

function toForm(f: Franchise) {
  const m = f.financials
  return {
    category: f.category as string, tagline: f.tagline, description: f.description, longDescription: f.longDescription,
    website: f.website, phone: f.phone ?? '', established: num(f.established), locations: num(f.locations), videoUrl: f.videoUrl ?? '',
    logoUrl: f.logoUrl ?? '', mediaImages: f.mediaImages ?? [],
    highlights: lines(f.highlights), idealCandidate: lines(f.idealCandidate), supportOffered: lines(f.supportOffered),
    trainingWeeks: num(f.trainingWeeks), territory: known(f.territory) ? f.territory : '', regions: f.regions ?? [],
    faqs: f.faqs ?? [],
    investmentMin: num(m.investmentMin), investmentMax: num(m.investmentMax), royaltyNotes: m.royaltyNotes ?? '',
    ...(Object.fromEntries(MONEY.map(([k]) => [k, known(m[k]) ? m[k] : ''])) as Record<(typeof MONEY)[number][0], string>),
  }
}
type Form = ReturnType<typeof toForm>

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-5">
      <div>
        <h3 className="font-black text-gray-900">{title}</h3>
        {intro && <p className="text-sm text-gray-600 mt-0.5">{intro}</p>}
      </div>
      {children}
    </section>
  )
}

export default function ListingTab({ session }: { session: BrandSession }) {
  const [form, setForm] = useState<Form | null>(null)
  const [info, setInfo] = useState<{ status: string; ownerChecked: boolean } | null>(null)
  const [changed, setChanged] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pictures, setPictures] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const take = (d: Answer) => {
    setInfo({ status: d.status, ownerChecked: d.ownerChecked })
    if (d.listing) setForm(toForm(d.listing))
    setChanged(false)
  }
  useEffect(() => {
    send<Answer>('/api/franchisor/listing', undefined, 'GET').then((r) => (r.ok ? take(r.data) : setError(r.data.error ?? '')))
  }, [])
  useEffect(() => {
    if (!changed) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  if (!form) return error ? <Notice>{error}</Notice> : <p className="text-sm text-gray-500">{info ? 'We couldn\'t find your page. Please send us a message from the Support tab.' : 'Loading your page…'}</p>

  const put = (patch: Partial<Form>) => { setForm({ ...form, ...patch }); setChanged(true); setSaved(false) }
  const bind = (k: keyof Form) => ({ value: form[k] as string, onChange: (e: { target: { value: string } }) => put({ [k]: e.target.value } as Partial<Form>) })

  async function addPictures(files: FileList | null, logo: boolean) {
    if (!files?.length || !form) return
    setPictures(true); setError('')
    try {
      if (logo) put({ logoUrl: await shrinkImage(files[0], 512) })
      else {
        const ready: string[] = []
        for (const f of Array.from(files).slice(0, MAX_PHOTOS - form.mediaImages.length)) ready.push(await shrinkImage(f))
        put({ mediaImages: [...form.mediaImages, ...ready] })
      }
    } catch (err) {
      setError((err as Error).message)
    }
    setPictures(false)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    setBusy(true); setError(''); setSaved(false)
    const site = form.website.trim()
    const { investmentMin, investmentMax, royaltyNotes, ...rest } = form
    const r = await send<Answer>('/api/franchisor/listing', {
      ...rest,
      website: site && !/^https?:\/\//i.test(site) ? `https://${site}` : site,
      established: digits(form.established), locations: digits(form.locations), trainingWeeks: digits(form.trainingWeeks),
      highlights: unlines(form.highlights), idealCandidate: unlines(form.idealCandidate), supportOffered: unlines(form.supportOffered),
      financials: { ...Object.fromEntries(MONEY.map(([k]) => [k, form[k]])), investmentMin: digits(investmentMin), investmentMax: digits(investmentMax), royaltyNotes },
    }, 'PATCH')
    setBusy(false)
    if (!r.ok) return setError(r.data.error ?? '')
    take(r.data); setSaved(true)
  }

  const live = info?.status === 'approved'
  return (
    <form onSubmit={save} className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-gray-900">Your page</h2>
          <p className="text-sm text-gray-600">{session.franchiseName}</p>
        </div>
        {live && <a href={`/directory/${session.franchiseId}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 border border-gray-300 rounded-xl px-3 py-2 text-sm font-semibold hover:border-gray-500">See it live <ExternalLink size={13} /></a>}
      </div>
      {!live && <Notice kind="info">{info?.status === 'pending' ? 'We\'re reviewing your page. It goes live once that\'s done, and you can keep editing it.' : 'Your page isn\'t showing in the directory. Send us a message from the Support tab to ask about it.'}</Notice>}
      {live && !info?.ownerChecked && <Notice kind="info">We still need to confirm you run this brand before your changes show to visitors. You can save them now.</Notice>}

      <Section title="The basics">
        <Field label="One-line summary" maxLength={120} {...bind('tagline')} hint="Shows under your name in the directory." />
        <Area label="Short description" required maxLength={600} {...bind('description')} />
        <Area label="Full description" optional rows={8} maxLength={6000} {...bind('longDescription')} />
        <div className="grid sm:grid-cols-2 gap-5">
          <Choice label="Industry" {...bind('category')}>{categories.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}</Choice>
          <Field label="Website" {...bind('website')} />
          <Field label="Year you started" inputMode="numeric" maxLength={4} {...bind('established')} />
          <Field label="Locations in Canada" inputMode="numeric" {...bind('locations')} />
          <Field label="Phone" type="tel" optional {...bind('phone')} hint="Only we can see this." />
        </div>
      </Section>

      <Section title="Logo, photos and video" intro="We make pictures smaller for you before they upload.">
        <div className="flex items-center gap-4">
          {form.logoUrl
            ? <img src={form.logoUrl} alt="Your logo" className="w-20 h-20 object-contain border border-gray-200 rounded-xl bg-white p-1" />
            : <span className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center text-xs text-gray-500">No logo</span>}
          <label className="border border-gray-300 rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer hover:border-gray-500 focus-within:ring-2 focus-within:ring-red-200">
            {form.logoUrl ? 'Change logo' : 'Add your logo'}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => { void addPictures(e.target.files, true); e.target.value = '' }} />
          </label>
          {form.logoUrl && <button type="button" onClick={() => put({ logoUrl: '' })} className="text-sm text-gray-600 underline">Remove</button>}
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800 mb-2">Photos ({form.mediaImages.length} of {MAX_PHOTOS})</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {form.mediaImages.map((src, i) => (
              <div key={`${i}-${src.length}`} className="relative">
                <img src={src} alt={`Photo ${i + 1}`} className="w-full h-28 object-cover rounded-xl border border-gray-200" />
                <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => put({ mediaImages: form.mediaImages.filter((_, n) => n !== i) })} className="absolute top-1.5 right-1.5 bg-white/95 rounded-lg p-2 shadow text-gray-700 hover:text-red-600"><Trash2 size={14} /></button>
              </div>
            ))}
            {form.mediaImages.length < MAX_PHOTOS && (
              <label className="h-28 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center gap-1 text-sm text-gray-600 cursor-pointer hover:border-gray-500 focus-within:ring-2 focus-within:ring-red-200">
                <ImagePlus size={18} /> {pictures ? 'Preparing…' : 'Add photos'}
                <input type="file" multiple disabled={pictures} accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => { void addPictures(e.target.files, false); e.target.value = '' }} />
              </label>
            )}
          </div>
        </div>
        <Field label="Video link" optional placeholder="YouTube or Vimeo address" {...bind('videoUrl')} />
      </Section>

      <Section title="What it costs" intro="Buyers filter by these. Leave out anything you'd rather discuss, and your page says to ask you.">
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="Total investment, from" inputMode="numeric" placeholder="250000" {...bind('investmentMin')} />
          <Field label="Total investment, up to" inputMode="numeric" placeholder="400000" {...bind('investmentMax')} />
          {MONEY.map(([k, label, eg]) => <Field key={k} label={label} placeholder={`For example ${eg}`} maxLength={80} {...bind(k)} />)}
        </div>
        <Field label="A note about fees" optional maxLength={300} {...bind('royaltyNotes')} />
      </Section>

      <Section title="Where you're looking for franchisees">
        <div className="grid sm:grid-cols-2 gap-2">
          {REGIONS.map((r) => (
            <label key={r} className="flex items-center gap-2.5 text-sm text-gray-800 py-1">
              <input type="checkbox" className="w-4 h-4 accent-red-600" checked={form.regions.includes(r)} onChange={(e) => put({ regions: e.target.checked ? [...form.regions, r] : form.regions.filter((x) => x !== r) })} />{r}
            </label>
          ))}
        </div>
        <Field label="Territory" optional maxLength={200} placeholder="For example: a protected area around each location" {...bind('territory')} />
      </Section>

      <Section title="Why choose you" intro="Put each point on its own line.">
        <Area label="Highlights" optional {...bind('highlights')} />
        <Area label="Who does well with you" optional {...bind('idealCandidate')} />
        <Area label="Support you give" optional {...bind('supportOffered')} />
        <Field label="Weeks of training" optional inputMode="numeric" {...bind('trainingWeeks')} />
      </Section>

      <Section title="Questions buyers ask">
        {form.faqs.map((f, i) => {
          const edit = (p: Partial<typeof f>) => put({ faqs: form.faqs.map((x, n) => (n === i ? { ...x, ...p } : x)) })
          return (
            <div key={i} className="border border-gray-200 rounded-xl p-4 space-y-4">
              <Field label={`Question ${i + 1}`} maxLength={200} value={f.q} onChange={(e) => edit({ q: e.target.value })} />
              <Area label="Answer" rows={3} maxLength={1200} value={f.a} onChange={(e) => edit({ a: e.target.value })} />
              <button type="button" onClick={() => put({ faqs: form.faqs.filter((_, n) => n !== i) })} className="text-sm text-gray-600 underline">Remove this question</button>
            </div>
          )
        })}
        {form.faqs.length < 12 && <button type="button" onClick={() => put({ faqs: [...form.faqs, { q: '', a: '' }] })} className="inline-flex items-center gap-2 border border-gray-300 rounded-xl px-4 py-2.5 text-sm font-semibold hover:border-gray-500"><Plus size={14} /> Add a question</button>}
      </Section>

      <div className="sticky bottom-0 bg-gray-50/95 border-t border-gray-200 py-3 space-y-3">
        {error && <Notice>{error}</Notice>}
        {saved && <Notice kind="ok">Saved{live && info?.ownerChecked ? '. Your page is up to date.' : '.'}</Notice>}
        <Submit busy={busy || pictures} disabled={busy || pictures || !changed}>{changed ? 'Save changes' : 'No changes to save'}</Submit>
      </div>
    </form>
  )
}
