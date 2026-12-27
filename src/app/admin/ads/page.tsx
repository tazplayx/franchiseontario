'use client'

import { useState } from 'react'
import { Act, AdminPage, day, List, Row, Tag, useAdmin } from '@/components/admin/kit'
import { formatCad } from '@/lib/ad-slots'

interface Ad {
  id: string; franchise_id: string; account_email: string; slot_id: string; weeks: number; title: string; body: string; cta_url: string; cta_label: string
  amount_cents: number; status: string; start_at: string | null; end_at: string | null; paid_at: string | null; hasImage: boolean; impressions: number; clicks: number
}
interface Data { revenueCents: number; liveCount: number; slots: { id: string; name: string; capacity: number; live: number; on: boolean }[]; campaigns: Ad[] }

export default function AdminAds() {
  const s = useAdmin<Data>('/api/admin/ads')
  const [sure, setSure] = useState('')
  const d = s.data
  const place = (id: string) => d?.slots.find((x) => x.id === id)?.name ?? id
  const waiting = d?.campaigns.filter((c) => c.status === 'pending_review') ?? []
  const rest = d?.campaigns.filter((c) => c.status !== 'pending_review') ?? []

  return (
    <AdminPage title="Advertising" intro={d ? `${formatCad(d.revenueCents)} booked, ${d.liveCount} showing now` : undefined} state={s}>
      <h2 className="font-black text-gray-900">Waiting for your approval</h2>
      <List empty="Nothing to review.">
        {waiting.map((c) => (
          <Row key={c.id} title={c.title} lines={[
            c.body,
            <span key="l" className="break-all">Button &ldquo;{c.cta_label}&rdquo; goes to {c.cta_url}</span>,
            `${place(c.slot_id)}, ${c.weeks} week${c.weeks > 1 ? 's' : ''}, ${formatCad(c.amount_cents)} paid ${day(c.paid_at)} by ${c.account_email}`,
            c.hasImage && <img key="i" src={`/api/ads/image/${encodeURIComponent(c.id)}`} alt="Picture in this ad" className="mt-2 max-h-40 rounded-xl border border-gray-200" />,
          ]}>
            <Act look="main" disabled={s.busy === c.id} onClick={() => s.act(c.id, '/api/admin/ads', { id: c.id, action: 'approve' }, 'PATCH', 'Approved. The ad is showing now.')}>Approve</Act>
            {sure === c.id
              ? <Act disabled={s.busy === c.id} onClick={() => s.act(c.id, '/api/admin/ads', { id: c.id, action: 'reject' }, 'PATCH', 'Turned down and refunded.')}>Yes, refund {formatCad(c.amount_cents)}</Act>
              : <Act onClick={() => setSure(c.id)}>Turn down and refund</Act>}
          </Row>
        ))}
      </List>
      <h2 className="font-black text-gray-900 pt-3">Ad spaces</h2>
      <List empty="">
        {(d?.slots ?? []).map((x) => (
          <Row key={x.id} title={x.name} tags={<Tag tone={x.on ? 'green' : 'gray'}>{x.on ? 'On' : 'Off'}</Tag>} lines={[`${x.live} of ${x.capacity} places in use`]}>
            <Act disabled={s.busy === x.id} onClick={() => s.act(x.id, '/api/admin/settings', { adSlot: { id: x.id, on: !x.on } }, 'PATCH', x.live && x.on ? 'Turned off. Paid ads in this space are hidden too.' : '')}>Turn {x.on ? 'off' : 'on'}</Act>
          </Row>
        ))}
      </List>
      <h2 className="font-black text-gray-900 pt-3">Earlier bookings</h2>
      <List empty="None yet.">
        {rest.map((c) => {
          const live = c.status === 'active' && !!c.end_at && Date.parse(c.end_at) > Date.now()
          return <Row key={c.id} title={c.title} tags={<Tag tone={live ? 'green' : c.status === 'rejected' ? 'red' : 'gray'}>{live ? 'Live' : c.status === 'rejected' ? 'Refunded' : 'Finished'}</Tag>}
            lines={[`${place(c.slot_id)}, ${formatCad(c.amount_cents)}, ${c.account_email}`, c.start_at && `${day(c.start_at)} to ${day(c.end_at)}: ${c.impressions} views, ${c.clicks} clicks`]} />
        })}
      </List>
    </AdminPage>
  )
}
