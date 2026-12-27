'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Field, Notice, Panel, send, Submit } from '@/components/ui/form'

/** Only our own dashboard, never an address someone put in a link. */
function nextPage(): string {
  const next = new URLSearchParams(window.location.search).get('next') ?? ''
  return /^\/dashboard(\?[\w=&-]*)?$/.test(next) ? next : '/dashboard'
}

export default function DashboardLoginPage() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [state, setState] = useState<{ busy?: boolean; error?: string; unverified?: boolean; resent?: boolean }>({})
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState({ busy: true })
    const r = await send<{ unverified?: boolean }>('/api/auth/login', form)
    if (r.ok) window.location.assign(nextPage())
    else setState({ error: r.data.error, unverified: r.data.unverified })
  }
  async function resend() {
    const r = await send('/api/auth/resend', { email: form.email })
    setState(r.ok ? { resent: true } : { error: r.data.error })
  }
  return (
    <Panel title="Sign in to your franchise account" intro="Manage your page, enquiries, plan and ads.">
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email" type="email" required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Password" type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {state.error && (
          <Notice>
            {state.error}
            {state.unverified && <button type="button" onClick={resend} className="block font-bold underline mt-1">Send the link again</button>}
          </Notice>
        )}
        {state.resent && <Notice kind="ok">A new link is on its way.</Notice>}
        <Submit busy={state.busy} className="w-full">Sign in</Submit>
      </form>
      <div className="flex flex-wrap justify-between gap-3 text-sm mt-6">
        <Link href="/forgot-password" className="text-gray-600 underline hover:text-gray-900">Forgot your password?</Link>
        <Link href="/register" className="text-red-600 font-semibold hover:underline">List your franchise</Link>
      </div>
      <p className="text-sm text-gray-600 mt-6 pt-6 border-t border-gray-100">
        Looking to buy a franchise? <Link href="/account" className="text-red-600 font-semibold hover:underline">Buyers sign in here</Link>
      </p>
    </Panel>
  )
}
