'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Field, Notice, Panel, send, Submit } from '@/components/ui/form'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<{ busy?: boolean; ok?: boolean; error?: string }>({})
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState({ busy: true })
    const r = await send('/api/auth/forgot', { email })
    setState(r.ok ? { ok: true } : { error: r.data.error })
  }
  return (
    <Panel title="Choose a new password" intro="For franchise brand accounts. We'll email you a link that works for one hour.">
      {state.ok ? (
        <Notice kind="ok">If that address has an account, the link is on its way. Look in your junk folder too.</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Field label="Your email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {state.error && <Notice>{state.error}</Notice>}
          <Submit busy={state.busy} className="w-full">Email me a link</Submit>
        </form>
      )}
      <p className="text-sm mt-6"><Link href="/dashboard/login" className="text-red-600 font-semibold hover:underline">Back to sign in</Link></p>
    </Panel>
  )
}
