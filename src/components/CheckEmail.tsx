'use client'

import { useState } from 'react'
import { MailCheck } from 'lucide-react'
import { Notice, Panel, send } from '@/components/ui/form'

/** Shown after a brand signs up: nothing is switched on until the address is confirmed. */
export default function CheckEmail({ email, sent, onChangeEmail }: { email: string; sent: boolean; onChangeEmail: () => void }) {
  const [state, setState] = useState<{ busy?: boolean; ok?: boolean; error?: string }>({})
  async function again() {
    setState({ busy: true })
    const r = await send('/api/auth/resend', { email })
    setState(r.ok ? { ok: true } : { error: r.data.error })
  }
  return (
    <Panel title="Confirm your email address" intro={<>We sent a link to <strong className="break-all">{email}</strong>. Open it to finish. It works for 24 hours.</>}>
      <MailCheck size={40} className="text-green-600 mb-5" aria-hidden />
      <div className="space-y-4">
        {!sent && !state.ok && <Notice>Your account is saved, but the email didn&apos;t go out. Please send it again.</Notice>}
        {state.ok && <Notice kind="ok">Sent again. Only the newest link works.</Notice>}
        {state.error && <Notice>{state.error}</Notice>}
        <p className="text-sm text-gray-600">Nothing there after a few minutes? Look in your junk folder.</p>
        <div className="flex flex-wrap gap-3 text-sm font-semibold">
          <button onClick={again} disabled={state.busy} className="border border-gray-300 rounded-xl px-4 py-2.5 hover:border-gray-500 disabled:opacity-60">{state.busy ? 'Sending…' : 'Send it again'}</button>
          <button onClick={onChangeEmail} className="px-4 py-2.5 text-gray-600 hover:text-gray-900 underline">Use a different address</button>
        </div>
      </div>
    </Panel>
  )
}
