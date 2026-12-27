'use client'

import Link from 'next/link'
import { useState } from 'react'
import CheckEmail from '@/components/CheckEmail'
import { Area, Field, Notice, Panel, send, Submit } from '@/components/ui/form'

interface Props {
  listing: { id: string; name: string; siteHost: string }
  hasOwner: boolean
}

export default function ClaimForm({ listing, hasOwner }: Props) {
  const [form, setForm] = useState({ contactName: '', title: '', email: '', password: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ email: string; sent: boolean } | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const domain = form.email.split('@')[1]?.trim().toLowerCase() ?? ''
  const matches = !!domain && !!listing.siteHost && (domain === listing.siteHost || domain.endsWith(`.${listing.siteHost}`))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const r = await send<{ email: string; emailSent: boolean }>('/api/register', { ...form, franchiseId: listing.id })
    setBusy(false)
    if (r.ok) setDone({ email: r.data.email, sent: r.data.emailSent })
    else setError(r.data.error ?? '')
  }

  if (done) return <CheckEmail email={done.email} sent={done.sent} onChangeEmail={() => setDone(null)} />

  return (
    <Panel wide title={`Claim ${listing.name}`} intro={
      <>
        Manage this page, keep its details right and receive the enquiries buyers send. It&apos;s free. You can open one enquiry at a time for $75, or have them all included with Premium.
      </>
    }>
      <form onSubmit={submit} className="space-y-5">
        {hasOwner && <Notice kind="info">Someone already manages this page. Send your claim and we&apos;ll check with both of you before anything changes.</Notice>}
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="Your name" required autoComplete="name" value={form.contactName} onChange={set('contactName')} />
          <Field label="Your job title" optional autoComplete="organization-title" value={form.title} onChange={set('title')} />
        </div>
        <Field label="Work email" type="email" required autoComplete="email" value={form.email} onChange={set('email')}
          hint={listing.siteHost ? `An address ending in @${listing.siteHost} is the quickest way in.` : undefined} />
        {domain && listing.siteHost && !matches && !hasOwner && (
          <Notice kind="info">That address isn&apos;t at {listing.siteHost}, so we&apos;ll check your claim by hand before you can open enquiries.</Notice>
        )}
        <Field label="Choose a password" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} hint="At least 8 characters." />
        <Area label="Anything that helps us confirm you work there" optional maxLength={2000} rows={3} value={form.message} onChange={set('message')} />
        {error && <Notice>{error}</Notice>}
        <Submit busy={busy} className="w-full">Claim this page</Submit>
        <p className="text-sm text-gray-600 text-center">
          Already have an account? <Link href="/dashboard/login" className="text-red-600 font-semibold hover:underline">Sign in</Link>
        </p>
      </form>
    </Panel>
  )
}
