'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import CheckEmail from '@/components/CheckEmail'
import { Area, Choice, Field, Notice, Panel, send, Submit } from '@/components/ui/form'
import { categories } from '@/data/categories'
import { listingIndex, type IndexItem } from '@/lib/listing-index'

const PLANS = [
  { id: 'basic', name: 'Basic', price: 'Free', note: 'Your page, and $75 to open an enquiry' },
  { id: 'premium', name: 'Premium', price: '$79/month', note: 'Every enquiry included' },
  { id: 'enterprise', name: 'Enterprise', price: '$199/month', note: 'Every enquiry, and first place' },
]
export const PLAN_CHOICE = 'fo_plan_choice'

export default function RegisterForm({ plan: asked }: { plan: string }) {
  const [plan, setPlan] = useState(PLANS.some((p) => p.id === asked) ? asked : 'basic')
  const [form, setForm] = useState({ franchiseName: '', category: '', website: '', established: '', locations: '', description: '', contactName: '', title: '', email: '', phone: '', password: '' })
  const [listed, setListed] = useState<IndexItem[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; claimUrl?: string } | null>(null)
  const [done, setDone] = useState<{ email: string; sent: boolean } | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  useEffect(() => { listingIndex().then(setListed).catch(() => {}) }, [])

  const typed = form.franchiseName.trim().toLowerCase()
  const similar = typed.length >= 3 ? listed.filter((l) => l.name.toLowerCase().includes(typed)).slice(0, 3) : []

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    const website = form.website.trim() && !/^https?:\/\//i.test(form.website.trim()) ? `https://${form.website.trim()}` : form.website.trim()
    const r = await send<{ email: string; emailSent: boolean; claimUrl?: string }>('/api/register', { ...form, website })
    setBusy(false)
    if (!r.ok) return setError({ text: r.data.error ?? '', claimUrl: r.data.claimUrl })
    try {
      if (plan === 'basic') localStorage.removeItem(PLAN_CHOICE)
      else localStorage.setItem(PLAN_CHOICE, plan)
    } catch { /* private window */ }
    setDone({ email: r.data.email, sent: r.data.emailSent })
    window.scrollTo(0, 0)
  }

  if (done) return <CheckEmail email={done.email} sent={done.sent} onChangeEmail={() => setDone(null)} />

  return (
    <Panel wide title="List your franchise" intro="Start with the basics. You can add photos, fees and areas from your dashboard once you confirm your email.">
      <form onSubmit={submit} className="space-y-8">
        <fieldset>
          <legend className="text-sm font-black text-gray-900 mb-3">1. Your plan</legend>
          <div className="grid sm:grid-cols-3 gap-3">
            {PLANS.map((p) => (
              <label key={p.id} className={`border-2 rounded-xl p-4 cursor-pointer focus-within:ring-2 focus-within:ring-red-200 ${plan === p.id ? 'border-red-600 bg-red-50' : 'border-gray-200 hover:border-gray-400'}`}>
                <input type="radio" name="plan" value={p.id} checked={plan === p.id} onChange={() => setPlan(p.id)} className="sr-only" />
                <span className="block font-bold text-gray-900 text-sm">{p.name}</span>
                <span className="block font-black text-red-600">{p.price}</span>
                <span className="block text-xs text-gray-600 mt-1">{p.note}</span>
              </label>
            ))}
          </div>
          {plan !== 'basic' && <p className="text-xs text-gray-600 mt-2">You pay after you confirm your email, not now.</p>}
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="text-sm font-black text-gray-900 mb-3">2. Your franchise</legend>
          <Field label="Franchise name" required maxLength={120} value={form.franchiseName} onChange={set('franchiseName')} />
          {similar.length > 0 && (
            <Notice kind="info">
              Is it one of these? Claim the page we already have, so you keep its enquiries.
              <span className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
                {similar.map((l) => <Link key={l.id} href={`/claim/${l.id}`} className="font-bold underline">{l.name}</Link>)}
              </span>
            </Notice>
          )}
          <div className="grid sm:grid-cols-2 gap-5">
            <Choice label="Industry" required value={form.category} onChange={set('category')}>
              <option value="">Choose one</option>
              {categories.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </Choice>
            <Field label="Website" required placeholder="yourbrand.ca" autoComplete="url" value={form.website} onChange={set('website')} />
            <Field label="Year you started" optional inputMode="numeric" maxLength={4} value={form.established} onChange={set('established')} />
            <Field label="Locations in Canada" optional inputMode="numeric" value={form.locations} onChange={set('locations')} />
          </div>
          <Area label="What does your franchise do?" required maxLength={600} value={form.description} onChange={set('description')} hint="Two or three sentences for someone thinking of buying one." />
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="text-sm font-black text-gray-900 mb-3">3. Your account</legend>
          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Your name" required autoComplete="name" value={form.contactName} onChange={set('contactName')} />
            <Field label="Your job title" optional autoComplete="organization-title" value={form.title} onChange={set('title')} />
            <Field label="Work email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} hint="Enquiries go to this address." />
            <Field label="Phone" type="tel" optional autoComplete="tel" value={form.phone} onChange={set('phone')} hint="Not shown on your page." />
          </div>
          <Field label="Choose a password" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} hint="At least 8 characters." />
        </fieldset>

        {error && <Notice>{error.text} {error.claimUrl && <Link href={error.claimUrl} className="font-bold underline">Claim the page</Link>}</Notice>}
        <Submit busy={busy} className="w-full">Create my listing</Submit>
        <p className="text-sm text-gray-600 text-center">
          Already have an account? <Link href="/dashboard/login" className="text-red-600 font-semibold hover:underline">Sign in</Link>
        </p>
      </form>
    </Panel>
  )
}
