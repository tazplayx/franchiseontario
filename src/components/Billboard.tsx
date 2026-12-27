'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAdSlotOn } from '@/components/AdSlots'
import { getAdSlot, formatCad, monthlyVisitors } from '@/lib/ad-slots'

interface LiveAd {
  id: string
  title: string
  body: string
  imageUrl?: string
  ctaUrl: string
  ctaLabel: string
}

function report(campaignId: string, type: 'impression' | 'click') {
  const body = JSON.stringify({ campaignId, type })
  if (!navigator.sendBeacon?.('/api/ads/event', new Blob([body], { type: 'application/json' }))) {
    fetch('/api/ads/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
  }
}

/**
 * An ad space. Shows one of the booked ads, always labelled, or an invitation to advertise.
 * The box has the same height in every state, so nothing on the page moves when the ad arrives.
 */
export default function Billboard({ slot, className = '' }: { slot: string; className?: string }) {
  const config = getAdSlot(slot)
  const on = useAdSlotOn(slot)
  const [ad, setAd] = useState<LiveAd | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!on) return
    let gone = false
    fetch(`/api/ads/${slot}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: LiveAd[]) => {
        if (gone || !Array.isArray(list) || !list.length) return
        const pick = list[Math.floor(Math.random() * list.length)]
        setAd(pick)
        report(pick.id, 'impression')
      })
      .catch(() => {})
      .finally(() => { if (!gone) setReady(true) })
    return () => { gone = true }
  }, [slot, on])

  if (!config || !on) return null

  const banner = config.size === 'banner'
  const box = `rounded-2xl overflow-hidden ${banner ? 'h-60 sm:h-44' : 'h-[300px]'} ${className}`

  if (ad) {
    return (
      <aside className={`${box} border border-gray-200 bg-white shadow-sm flex flex-col`} aria-label="Advertisement">
        <p className="text-[10px] uppercase tracking-widest text-gray-500 px-4 pt-2 shrink-0">Advertisement</p>
        <a
          href={ad.ctaUrl}
          target="_blank"
          rel="sponsored noopener noreferrer"
          onClick={() => report(ad.id, 'click')}
          className={`flex-1 min-h-0 p-4 pt-2 flex gap-4 hover:bg-gray-50 transition-colors ${banner ? 'flex-col sm:flex-row sm:items-center' : 'flex-col'}`}
        >
          {ad.imageUrl && (
            <img src={ad.imageUrl} alt="" loading="lazy" className={`object-cover rounded-xl shrink-0 ${banner ? 'w-full h-20 sm:w-56 sm:h-full' : 'w-full h-28'}`} />
          )}
          <span className="block min-w-0">
            <span className="block font-bold text-gray-900 text-sm leading-snug line-clamp-2">{ad.title}</span>
            <span className="block text-xs text-gray-600 mt-1 leading-relaxed line-clamp-3">{ad.body}</span>
            <span className="inline-block mt-2 text-xs font-semibold text-red-600">{ad.ctaLabel} →</span>
          </span>
        </a>
      </aside>
    )
  }

  const visitors = monthlyVisitors()
  return (
    <aside className={`${box} border-2 border-dashed border-gray-200 bg-white/60 p-4 flex flex-col items-center justify-center text-center transition-opacity ${ready ? 'opacity-100' : 'opacity-0'}`} aria-label="Advertising space">
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Advertising space</p>
      <p className="font-bold text-gray-900 mt-1 text-sm">{config.name}</p>
      <p className="text-xs text-gray-600 mt-1 leading-relaxed">
        From {formatCad(config.weeklyCents)} a week{visitors > 0 ? `, seen by about ${visitors.toLocaleString('en-CA')} visitors a month` : ''}.
      </p>
      <Link href="/advertise" className="inline-block mt-3 text-xs font-bold bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-full transition-colors">
        Advertise here
      </Link>
    </aside>
  )
}
