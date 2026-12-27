'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Heart, X } from 'lucide-react'
import { Choice, Field, Notice, Panel, send, Submit } from '@/components/ui/form'
import type { Franchise } from '@/data/categories'
import { investmentShort } from '@/data/clean'
import { BUDGETS } from '@/lib/lead-consent'
import { forgetWishlist, getWishlist, isWishlisted, syncWishlist, takeWishlist, toggleWishlist } from '@/lib/wishlist'

interface Buyer { email: string; name: string; phone: string; city: string; investmentBudget: string }
interface Enquiry { id: string; franchiseId: string; franchiseName: string; sentAt: string; brandJoined: boolean }
interface Me { buyer: Buyer | null; saved: string[]; enquiries: Enquiry[] }

export default function AccountPage() {
  const [token, setToken] = useState('')
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const r = await send<Me>('/api/buyer/me', undefined, 'GET')
    if (r.ok) { if (r.data.buyer) takeWishlist(r.data.saved); setMe(r.data) }
    else setError(r.data.error ?? '')
  }, [])

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token')
    if (t) {
      setToken(t)
      // The link shouldn't stay in the address bar or the history
      window.history.replaceState(null, '', '/account')
    } else void load()
  }, [load])

  async function signIn() {
    setBusy(true); setError('')
    const r = await send('/api/buyer/signin', { token })
    setBusy(false); setToken('')
    if (!r.ok) { setMe({ buyer: null, saved: [], enquiries: [] }); return setError(r.data.error ?? '') }
    await syncWishlist()
    void load()
  }

  if (token) {
    return (
      <Panel title="Sign in to FranchiseOntario" intro="Press the button to finish signing in on this device.">
        <Submit busy={busy} onClick={signIn} className="w-full">Sign in</Submit>
      </Panel>
    )
  }
  if (!me) return error ? <Panel title="Something went wrong"><Notice>{error}</Notice></Panel> : <p className="min-h-[60vh] flex items-center justify-center text-sm text-gray-600">Loading…</p>

  return (
    <div className="bg-gray-50 min-h-[70vh]">
      <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-gray-900">Your franchises</h1>
            {me.buyer && <p className="text-sm text-gray-600 break-all">{me.buyer.email}</p>}
          </div>
          {me.buyer && <button onClick={async () => { await send('/api/buyer/signout', {}); forgetWishlist(); window.location.assign('/') }} className="text-sm text-gray-700 underline">Sign out</button>}
        </div>
        {error && <Notice>{error}</Notice>}
        <Saved />
        {me.buyer ? <><Enquiries list={me.enquiries} /><Details buyer={me.buyer} /></> : <LinkForm />}
      </div>
    </div>
  )
}

function LinkForm() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const r = await send('/api/buyer/link', { email })
    setBusy(false)
    if (r.ok) setSent(true)
    else setError(r.data.error ?? '')
  }
  return (
    <section className="bg-white border border-gray-200 rounded-2xl p-6">
      <h2 className="font-black text-gray-900">Keep your list and your enquiries</h2>
      <p className="text-sm text-gray-600 mt-1 mb-5">Sign in with your email to see them on any device. There&apos;s no password: we send you a link.</p>
      {sent ? <Notice kind="ok">Check your email. The link we sent to <strong className="break-all">{email}</strong> signs you in.</Notice> : (
        <form onSubmit={submit} className="space-y-4 max-w-md">
          <Field label="Your email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <Notice>{error}</Notice>}
          <Submit busy={busy}>Email me a link</Submit>
        </form>
      )}
      <p className="text-sm text-gray-600 mt-5">Do you run a franchise? <Link href="/dashboard/login" className="text-red-600 font-semibold hover:underline">Sign in to your brand account</Link></p>
    </section>
  )
}

function Saved() {
  const [ids, setIds] = useState<string[]>([])
  const [cards, setCards] = useState<Franchise[] | null>(null)

  useEffect(() => {
    const list = getWishlist().slice(0, 100)
    setIds(list)
    if (!list.length) return setCards([])
    send<Franchise[]>(`/api/listings?ids=${list.map(encodeURIComponent).join(',')}`, undefined, 'GET').then((r) => setCards(r.ok ? r.data : []))
  }, [])

  function remove(id: string) {
    if (isWishlisted(id)) toggleWishlist(id)
    setIds((all) => all.filter((x) => x !== id))
  }
  const shown = ids.map((id) => cards?.find((c) => c.id === id)).filter((c): c is Franchise => !!c)

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h2 className="font-black text-gray-900">Saved</h2>
        {shown.length > 1 && <Link href={`/compare?ids=${shown.slice(0, 3).map((c) => c.id).join(',')}`} className="text-sm text-red-600 font-semibold hover:underline">Compare {shown.length > 3 ? 'the first 3' : 'them'}</Link>}
      </div>
      {!cards ? <p className="text-sm text-gray-600">Loading…</p> : shown.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
          <Heart size={24} className="mx-auto text-gray-300 mb-2" />
          <p className="text-sm text-gray-700">Press the heart on a franchise to keep it here. <Link href="/directory" className="text-red-600 font-semibold hover:underline">Browse the directory</Link></p>
        </div>
      ) : (
        <ul className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
          {shown.map((f) => (
            <li key={f.id} className="flex items-center gap-3 p-4">
              <Link href={`/directory/${f.id}`} className="flex-1 min-w-0">
                <span className="block font-bold text-gray-900 hover:text-red-600">{f.name}</span>
                <span className="block text-sm text-gray-600">{f.category}, {investmentShort(f)}</span>
              </Link>
              <button onClick={() => remove(f.id)} aria-label={`Remove ${f.name}`} className="p-3 text-gray-500 hover:text-red-600"><X size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Enquiries({ list }: { list: Enquiry[] }) {
  return (
    <section>
      <h2 className="font-black text-gray-900 mb-3">Enquiries you&apos;ve sent</h2>
      {list.length === 0 ? <p className="text-sm text-gray-600">None yet.</p> : (
        <ul className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
          {list.map((e) => (
            <li key={e.id} className="p-4 flex flex-wrap justify-between gap-2">
              <span>
                <Link href={`/directory/${e.franchiseId}`} className="font-bold text-gray-900 hover:text-red-600">{e.franchiseName}</Link>
                <span className="block text-sm text-gray-600">{e.brandJoined ? 'The brand has your enquiry in its account.' : 'This brand hasn\'t joined yet. We\'re keeping your enquiry for it.'}</span>
              </span>
              <span className="text-sm text-gray-600">{new Date(e.sentAt).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Details({ buyer }: { buyer: Buyer }) {
  const [form, setForm] = useState(buyer)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [sure, setSure] = useState(false)
  const bind = (k: keyof Buyer) => ({ value: form[k] ?? '', onChange: (e: { target: { value: string } }) => { setForm({ ...form, [k]: e.target.value }); setNote(null) } })

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { name, phone, city, investmentBudget } = form
    const r = await send('/api/buyer/me', { name, phone, city, investmentBudget }, 'PATCH')
    setBusy(false)
    setNote({ ok: r.ok, text: r.ok ? 'Saved. We\'ll fill these in for you next time.' : r.data.error ?? '' })
  }
  async function erase() {
    const r = await send('/api/buyer/me', undefined, 'DELETE')
    if (!r.ok) return setNote({ ok: false, text: r.data.error ?? '' })
    forgetWishlist()
    window.location.assign('/')
  }
  return (
    <section className="bg-white border border-gray-200 rounded-2xl p-6">
      <h2 className="font-black text-gray-900 mb-1">Your details</h2>
      <p className="text-sm text-gray-600 mb-5">We fill these into enquiry forms for you. A brand only sees them when you send it an enquiry.</p>
      <form onSubmit={save} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Name" autoComplete="name" optional maxLength={120} {...bind('name')} />
          <Field label="Phone" type="tel" autoComplete="tel" optional maxLength={40} {...bind('phone')} />
          <Field label="City" autoComplete="address-level2" optional maxLength={80} {...bind('city')} />
          <Choice label="Budget" optional {...bind('investmentBudget')}><option value="">Not sure yet</option>{BUDGETS.map((b) => <option key={b} value={b}>{b}</option>)}</Choice>
        </div>
        {note && <Notice kind={note.ok ? 'ok' : 'error'}>{note.text}</Notice>}
        <Submit busy={busy}>Save</Submit>
      </form>
      <div className="border-t border-gray-100 mt-6 pt-4 text-sm text-gray-700">
        {!sure ? <button onClick={() => setSure(true)} className="underline">Delete my account</button> : (
          <p>This deletes your sign-in, details, saved list, and any enquiry no brand has received yet. A brand that already has your enquiry keeps it. <button onClick={erase} className="font-bold text-red-700 underline">Delete it</button> or <button onClick={() => setSure(false)} className="underline">keep it</button></p>
        )}
      </div>
    </section>
  )
}
