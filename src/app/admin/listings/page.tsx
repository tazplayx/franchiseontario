'use client'

import { useEffect, useState } from 'react'
import { Act, AdminPage, has, List, Pick, Row, Search, Tag, useAdmin } from '@/components/admin/kit'
import { Area, Choice, Field, send, Submit } from '@/components/ui/form'
import { categories, type Franchise } from '@/data/categories'
import { investmentShort, known } from '@/data/clean'
import { shrinkImage } from '@/lib/shrink-image'

const PAGE = 40
const TIERS = [['basic', 'Basic'], ['premium', 'Premium'], ['enterprise', 'Enterprise']] as const

export default function AdminListings() {
  const s = useAdmin<Franchise[]>('/api/admin/listings?view=directory')
  const [hidden, setHidden] = useState<{ id: string; name: string }[]>([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [count, setCount] = useState(PAGE)
  const [editing, setEditing] = useState('')
  const [sure, setSure] = useState('')
  const at = (id: string) => `/api/admin/listings?id=${encodeURIComponent(id)}`
  const rows = (s.data ?? []).filter((f) => (!cat || f.category === cat) && has(q, f.name, f.city))

  useEffect(() => { send<{ id: string; name: string }[]>('/api/admin/listings?status=removed', undefined, 'GET').then((r) => r.ok && setHidden(r.data)) }, [s.data])
  useEffect(() => setCount(PAGE), [q, cat])

  return (
    <AdminPage title="Listings" intro={s.data ? `${s.data.length} showing in the directory` : undefined} state={s}
      tools={<div className="flex gap-2"><Search value={q} onChange={setQ} /><Pick label="Industry" value={cat} onChange={setCat} options={[['', 'All industries'], ...categories.map((c) => [c.name, c.name] as const)]} /></div>}>
      <List empty="No listing matches.">
        {rows.slice(0, count).map((f) => editing === f.id
          ? <li key={f.id} className="p-5"><Editor f={f} onCancel={() => setEditing('')} onSave={async (body) => { const r = await s.act(f.id, at(f.id), body, 'PATCH', `${f.name} saved.`); if (r.ok) setEditing('') }} busy={s.busy === f.id} /></li>
          : (
            <Row key={f.id} title={<a href={`/directory/${f.id}`} target="_blank" className="hover:underline">{f.name}</a>} tags={f.isMember ? <Tag tone="green">Joined</Tag> : null} lines={[`${f.category}, ${investmentShort(f)}`]}>
              <Pick label={`Plan for ${f.name}`} value={f.tier ?? 'basic'} onChange={(tier) => s.act(f.id, at(f.id), { tier })} options={TIERS} />
              <Act onClick={() => setEditing(f.id)}>Edit</Act>
              {sure === f.id
                ? <Act look="main" disabled={s.busy === f.id} onClick={() => s.act(f.id, at(f.id), undefined, 'DELETE', `${f.name} is hidden. You can show it again below.`)}>Hide it</Act>
                : <Act onClick={() => setSure(f.id)}>Hide</Act>}
            </Row>
          ))}
      </List>
      {rows.length > count && <Act onClick={() => setCount(count + PAGE)}>Show more</Act>}
      {hidden.length > 0 && (
        <>
          <h2 className="font-black text-gray-900 pt-3">Hidden</h2>
          <List empty="">{hidden.map((h) => <Row key={h.id} title={h.name} lines={[]}><Act disabled={s.busy === h.id} onClick={() => s.act(h.id, at(h.id), { status: 'approved' }, 'PATCH', `${h.name} is showing again.`)}>Show again</Act></Row>)}</List>
        </>
      )}
    </AdminPage>
  )
}

function Editor({ f, onSave, onCancel, busy }: { f: Franchise; onSave: (body: Record<string, unknown>) => void; onCancel: () => void; busy: boolean }) {
  const m = f.financials
  const start = {
    name: f.name, category: f.category as string, tagline: f.tagline, description: f.description, longDescription: f.longDescription, website: f.website,
    locations: f.locations ? String(f.locations) : '', established: f.established ? String(f.established) : '',
    franchiseFee: known(m.franchiseFee) ? m.franchiseFee : '', royaltyRate: known(m.royaltyRate) ? m.royaltyRate : '',
    investmentMin: m.investmentMin ? String(m.investmentMin) : '', investmentMax: m.investmentMax ? String(m.investmentMax) : '',
  }
  const [form, setForm] = useState(start)
  const [logo, setLogo] = useState<string | null>(null)
  const [error, setError] = useState('')
  const bind = (k: keyof typeof start) => ({ value: form[k], onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }) })
  const num = (v: string) => Number(v.replace(/[^\d.]/g, '')) || 0

  function submit(e: React.FormEvent) {
    e.preventDefault()
    // Send only what was changed, so the rest of the page keeps its own source
    const diff: Record<string, unknown> = {}
    const money: Record<string, unknown> = {}
    for (const k of Object.keys(start) as (keyof typeof start)[]) {
      if (form[k] === start[k]) continue
      if (k === 'franchiseFee' || k === 'royaltyRate') money[k] = form[k]
      else if (k === 'investmentMin' || k === 'investmentMax') money[k] = num(form[k])
      else diff[k] = k === 'locations' || k === 'established' ? num(form[k]) : form[k]
    }
    if (Object.keys(money).length) diff.financials = money
    if (logo !== null) diff.logoUrl = logo
    if (Object.keys(diff).length) onSave(diff)
    else onCancel()
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Name" required {...bind('name')} />
        <Choice label="Industry" {...bind('category')}>{categories.map((c) => <option key={c.name}>{c.name}</option>)}</Choice>
        <Field label="Website" {...bind('website')} />
        <Field label="Summary" maxLength={120} {...bind('tagline')} />
        <Field label="Investment from" inputMode="numeric" {...bind('investmentMin')} />
        <Field label="Investment up to" inputMode="numeric" {...bind('investmentMax')} />
        <Field label="Franchise fee" {...bind('franchiseFee')} />
        <Field label="Royalty" {...bind('royaltyRate')} />
        <Field label="Locations in Canada" inputMode="numeric" {...bind('locations')} />
        <Field label="Year started" inputMode="numeric" {...bind('established')} />
      </div>
      <Area label="Short description" maxLength={600} {...bind('description')} />
      <Area label="Full description" rows={6} maxLength={6000} {...bind('longDescription')} />
      <label className="block text-sm font-semibold text-gray-800">New logo (optional)
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="block mt-1.5 text-sm font-normal" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { setLogo(await shrinkImage(file, 512)); setError('') } catch (x) { setError((x as Error).message) } }} />
      </label>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2"><Submit busy={busy}>Save</Submit><Act onClick={onCancel}>Cancel</Act></div>
    </form>
  )
}
