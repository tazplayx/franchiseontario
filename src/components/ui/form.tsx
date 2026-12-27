'use client'

import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle, Eye, EyeOff, Loader2 } from 'lucide-react'

export const inputClass =
  'w-full border border-gray-300 rounded-xl px-4 py-3 text-base sm:text-sm text-gray-900 bg-white placeholder:text-gray-400 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 disabled:bg-gray-100 disabled:text-gray-500'

function Wrap({ id, label, hint, optional, children }: { id: string; label: string; hint?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-gray-800 mb-1.5">
        {label}{optional && <span className="font-normal text-gray-500"> (optional)</span>}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  )
}

type Extra = { label: string; hint?: string; optional?: boolean }

export function Field({ label, hint, optional, type = 'text', ...rest }: Extra & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const [show, setShow] = useState(false)
  const secret = type === 'password'
  return (
    <Wrap id={id} label={label} hint={hint} optional={optional}>
      <div className="relative">
        <input id={id} type={secret && show ? 'text' : type} aria-describedby={hint ? `${id}-hint` : undefined} className={`${inputClass} ${secret ? 'pr-12' : ''}`} {...rest} />
        {secret && (
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1 top-1/2 -translate-y-1/2 p-3 text-gray-500 hover:text-gray-800">
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
    </Wrap>
  )
}

export function Area({ label, hint, optional, ...rest }: Extra & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} optional={optional}>
      <textarea id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={inputClass} rows={4} {...rest} />
    </Wrap>
  )
}

export function Choice({ label, hint, optional, children, ...rest }: Extra & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} optional={optional}>
      <select id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={inputClass} {...rest}>{children}</select>
    </Wrap>
  )
}

export function Notice({ kind = 'error', children }: { kind?: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const look = kind === 'error' ? 'bg-red-50 border-red-200 text-red-800' : kind === 'ok' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-amber-50 border-amber-200 text-amber-900'
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 border rounded-xl px-4 py-3 text-sm ${look}`}>
      {kind === 'ok' ? <CheckCircle size={16} className="shrink-0 mt-0.5" /> : <AlertCircle size={16} className="shrink-0 mt-0.5" />}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function Submit({ busy, children, className = '', ...rest }: { busy?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button disabled={busy} className={`inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-sm px-6 py-3 rounded-xl transition-colors ${className}`} {...rest}>
      {busy && <Loader2 size={16} className="animate-spin" />}{children}
    </button>
  )
}

/** The white card in the middle of the page that the sign-in and sign-up steps share. */
export function Panel({ title, intro, children, wide }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-[70vh] bg-gray-50 px-4 py-12">
      <div className={`${wide ? 'max-w-2xl' : 'max-w-md'} mx-auto bg-white border border-gray-200 rounded-2xl shadow-sm p-6 sm:p-8`}>
        <h1 className="text-2xl font-black text-gray-900 mb-2">{title}</h1>
        {intro && <div className="text-sm text-gray-600 mb-6 leading-relaxed">{intro}</div>}
        {children}
      </div>
    </div>
  )
}

/** Sends JSON and always comes back with something to show. */
export async function send<T = Record<string, unknown>>(url: string, body?: unknown, method = 'POST'): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch(url, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const data = (await res.json().catch(() => ({}))) as T & { error?: string }
    if (!res.ok && !data.error) data.error = res.status === 413 ? 'Those pictures are too large together. Please use fewer.' : 'Something went wrong. Please try again.'
    return { ok: res.ok, status: res.status, data }
  } catch {
    return { ok: false, status: 0, data: { error: 'We couldn\'t reach the site. Check your connection and try again.' } as T & { error?: string } }
  }
}
