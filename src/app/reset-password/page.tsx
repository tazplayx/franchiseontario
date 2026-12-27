'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Field, Notice, Panel, send, Submit } from '@/components/ui/form'

export default function ResetPasswordPage() {
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [state, setState] = useState<{ busy?: boolean; ok?: boolean; error?: string }>({})
  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '')
    window.history.replaceState(null, '', '/reset-password')
  }, [])
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState({ busy: true })
    const r = await send('/api/auth/reset', { token, password })
    setState(r.ok ? { ok: true } : { error: r.data.error })
  }
  return (
    <Panel title="Choose a new password">
      {state.ok ? (
        <div className="space-y-5">
          <Notice kind="ok">Your password is changed. Anyone else who was signed in has been signed out.</Notice>
          <Link href="/dashboard/login" className="inline-block bg-red-600 hover:bg-red-700 text-white font-bold text-sm px-6 py-3 rounded-xl">Sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Field label="New password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters." />
          {state.error && <Notice>{state.error} <Link href="/forgot-password" className="font-bold underline">Get a new link</Link></Notice>}
          <Submit busy={state.busy} className="w-full">Save my password</Submit>
        </form>
      )}
    </Panel>
  )
}
