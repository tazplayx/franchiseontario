'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { CreditCard, FileText, HelpCircle, Inbox, LogOut, Megaphone } from 'lucide-react'
import AdsTab from '@/components/dashboard/AdsTab'
import BillingTab from '@/components/dashboard/BillingTab'
import LeadsTab from '@/components/dashboard/LeadsTab'
import ListingTab from '@/components/dashboard/ListingTab'
import SupportTab from '@/components/dashboard/SupportTab'
import { Notice, send } from '@/components/ui/form'
import { brandSession, brandSignOut, type BrandSession } from '@/lib/brand-session'

const TABS = [
  { id: 'leads', label: 'Enquiries', icon: Inbox },
  { id: 'listing', label: 'Your page', icon: FileText },
  { id: 'ads', label: 'Advertising', icon: Megaphone },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'support', label: 'Support', icon: HelpCircle },
] as const
type Tab = (typeof TABS)[number]['id']

const waiting = <p className="min-h-[60vh] flex items-center justify-center text-sm text-gray-600">Loading your account…</p>

export default function DashboardPage() {
  return <Suspense fallback={waiting}><Dashboard /></Suspense>
}

function Dashboard() {
  const router = useRouter()
  const asked = useSearchParams().get('tab')
  const tab: Tab = TABS.some((t) => t.id === asked) ? (asked as Tab) : 'leads'
  const [session, setSession] = useState<BrandSession | null>(null)
  const [editing, setEditing] = useState(false)
  const [unread, setUnread] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    brandSession().then((s) => {
      if (!s) return router.replace(`/dashboard/login?next=${encodeURIComponent(`/dashboard${window.location.search}`)}`)
      setSession(s)
      if (s.status === 'active') {
        send<{ leads: { read: boolean }[] }>('/api/franchisor/leads', undefined, 'GET').then((r) => r.ok && setUnread(r.data.leads.filter((l) => !l.read).length))
      }
    }).catch(() => setFailed(true))
  }, [router])

  const go = (t: Tab) => { window.history.pushState(null, '', `/dashboard?tab=${t}`); window.scrollTo(0, 0) }
  // Once opened, the editor stays in place behind the other tabs so unsaved changes survive a look around
  useEffect(() => { if (tab === 'listing') setEditing(true) }, [tab])
  const onTier = useCallback((tier: BrandSession['tier']) => setSession((s) => (s && s.tier !== tier ? { ...s, tier } : s)), [])

  if (failed) return <div className="max-w-md mx-auto px-4 py-20"><Notice>We couldn&apos;t load your account. <button onClick={() => window.location.reload()} className="font-bold underline">Try again</button></Notice></div>
  if (!session) return waiting

  const active = session.status === 'active'
  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="max-w-6xl mx-auto px-4 py-6 md:py-10 md:grid md:grid-cols-[220px_1fr] md:gap-8">
        <div className="mb-5 md:mb-0">
          <div className="flex md:block items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h1 className="font-black text-gray-900 break-words">{session.franchiseName}</h1>
              <p className="text-xs text-gray-600 break-all">{session.email}</p>
            </div>
            <button onClick={async () => { await brandSignOut(); window.location.assign('/') }} className="md:mt-3 inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 shrink-0"><LogOut size={14} /> Sign out</button>
          </div>
          <nav aria-label="Your account" className="flex md:flex-col gap-1 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 pb-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)} className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold ${tab === id ? 'bg-red-600 text-white' : 'text-gray-700 hover:bg-gray-200'}`}>
                <Icon size={15} /> {label}
                {id === 'leads' && unread > 0 && <span className={`text-xs rounded-full px-2 ${tab === id ? 'bg-white text-red-700' : 'bg-red-600 text-white'}`} aria-label={`${unread} unread`}>{unread}</span>}
              </button>
            ))}
          </nav>
        </div>
        <div className="min-w-0 space-y-5">
          {session.status === 'pending' && <Notice kind="info"><strong>We&apos;re confirming that you work for {session.franchiseName}.</strong> We&apos;ll email you when that&apos;s done. Enquiries sent meanwhile are kept for you.</Notice>}
          {session.status === 'suspended' && <Notice>This account is paused. Please send us a message from the Support tab.</Notice>}
          {tab === 'support' ? <SupportTab session={session} />
            : tab === 'billing' ? <BillingTab session={session} onTier={onTier} />
            : tab === 'ads' ? <AdsTab session={session} />
            : !active ? <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-700">This opens as soon as your account is confirmed.</div>
            : tab === 'listing' ? null
            : <LeadsTab session={session} onUnread={setUnread} />}
          {active && editing && <div hidden={tab !== 'listing'}><ListingTab session={session} /></div>}
        </div>
      </div>
    </div>
  )
}
