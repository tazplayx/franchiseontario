'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Field, Notice, Panel, send, Submit } from '@/components/ui/form'
import { PLAN_CHOICE } from '@/components/RegisterForm'

type State = { step: 'ready' | 'busy' | 'pending' | 'done' } | { step: 'failed'; error: string }

export default function VerifyEmailPage() {
  const [token, setToken] = useState<string | null>(null)
  const [state, setState] = useState<State>({ step: 'ready' })
  const [email, setEmail] = useState('')
  const [resent, setResent] = useState<{ ok?: boolean; error?: string }>({})

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '')
    // The link shouldn't stay in the address bar or the history
    window.history.replaceState(null, '', '/verify-email')
  }, [])

  async function confirm() {
    setState({ step: 'busy' })
    const r = await send<{ status: string; already?: boolean; session?: unknown }>('/api/auth/verify', { token })
    if (!r.ok) return setState({ step: 'failed', error: r.data.error ?? '' })
    if (r.data.status === 'active') {
      if (r.data.already && !r.data.session) return setState({ step: 'done' })
      let plan = ''
      try { plan = localStorage.getItem(PLAN_CHOICE) ?? ''; localStorage.removeItem(PLAN_CHOICE) } catch { /* private window */ }
      window.location.assign(plan === 'premium' || plan === 'enterprise' ? `/dashboard?tab=billing&plan=${plan}` : '/dashboard')
    } else setState({ step: 'pending' })
  }

  async function resend(e: React.FormEvent) {
    e.preventDefault()
    const r = await send('/api/auth/resend', { email })
    setResent(r.ok ? { ok: true } : { error: r.data.error })
  }

  if (state.step === 'pending') {
    return (
      <Panel title="Thanks, your address is confirmed" intro="We're checking that you work for this brand before we hand over its page and enquiries. We'll email you as soon as that's done.">
        <Link href="/dashboard" className="text-red-600 font-semibold text-sm hover:underline">Go to your dashboard</Link>
      </Panel>
    )
  }
  if (state.step === 'done') {
    return (
      <Panel title="Your address is already confirmed" intro="Sign in to carry on.">
        <Link href="/dashboard/login" className="text-red-600 font-semibold text-sm hover:underline">Sign in</Link>
      </Panel>
    )
  }
  if (state.step === 'failed' || token === '') {
    return (
      <Panel title="We need to send you a new link">
        <form onSubmit={resend} className="space-y-5">
          <Notice>{state.step === 'failed' ? state.error : 'This page only works from the link in your email.'}</Notice>
          {resent.ok
            ? <Notice kind="ok">If that address has an account to confirm, a new link is on its way.</Notice>
            : <>
                <Field label="Your email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                {resent.error && <Notice>{resent.error}</Notice>}
                <Submit className="w-full">Send a new link</Submit>
              </>}
        </form>
      </Panel>
    )
  }
  return (
    <Panel title="One last step" intro="Press the button to confirm your email address and open your dashboard.">
      <Submit busy={state.step === 'busy' || token === null} onClick={confirm} className="w-full">Confirm my email</Submit>
    </Panel>
  )
}
