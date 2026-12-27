'use client'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'

function Unsubscribe() {
  const token = useSearchParams().get('token') ?? ''
  const [state, setState] = useState<'ask' | 'busy' | 'done' | 'error'>('ask')

  async function stop() {
    setState('busy')
    const res = await fetch(`/api/unsubscribe?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => null)
    setState(res?.ok ? 'done' : 'error')
  }

  return (
    <div className="max-w-md mx-auto px-4 pt-36 pb-24 text-center">
      {state === 'done' ? (
        <>
          <h1 className="text-2xl font-black text-gray-900 mb-3">You won&apos;t get these emails again</h1>
          <p className="text-gray-600">We&apos;ve removed this address from emails about waiting enquiries.</p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-black text-gray-900 mb-3">Stop emails about enquiries?</h1>
          <p className="text-gray-600 mb-6">We&apos;ll stop writing to this address when someone asks about your franchise.</p>
          <button
            onClick={stop}
            disabled={!token || state === 'busy'}
            className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl"
          >
            {state === 'busy' ? 'Saving…' : 'Stop these emails'}
          </button>
          {(state === 'error' || !token) && (
            <p role="alert" className="text-red-700 text-sm mt-4">
              This link didn&apos;t work. Write to us through the <a href="/support" className="underline">support page</a> and we&apos;ll do it for you.
            </p>
          )}
        </>
      )}
    </div>
  )
}

export default function UnsubscribePage() {
  return <Suspense><Unsubscribe /></Suspense>
}
