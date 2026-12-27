'use client'

import { useState } from 'react'
import { Act, AdminPage, day, List, Pick, Row, Tag, useAdmin } from '@/components/admin/kit'

interface Listing { id: string; name: string; category: string; tier: string; email: string; contact_name: string; phone: string; website: string; city: string; description: string; status: string; submitted_at: string }
const NAMES: Record<string, string> = { pending: 'Waiting', approved: 'Showing', rejected: 'Turned down', removed: 'Hidden' }

export default function AdminNewListings() {
  const s = useAdmin<Listing[]>('/api/admin/listings')
  const [show, setShow] = useState('all')
  const set = (l: Listing, status: string, done: string) => s.act(l.id, `/api/admin/listings?id=${encodeURIComponent(l.id)}`, { status }, 'PATCH', done)
  return (
    <AdminPage title="New listings" intro="Pages that brands added themselves." state={s}
      tools={<Pick label="Show" value={show} onChange={setShow} options={[['all', 'All'], ...Object.entries(NAMES)]} />}>
      <List empty="No listings here.">
        {(s.data ?? []).filter((l) => show === 'all' || l.status === show).map((l) => (
          <Row key={l.id} title={l.name} tags={<Tag tone={l.status === 'approved' ? 'green' : l.status === 'pending' ? 'amber' : 'gray'}>{NAMES[l.status] ?? l.status}</Tag>}
            lines={[[l.category, l.city, l.tier].filter(Boolean).join(', '), l.description, [l.contact_name, l.email, l.phone].filter(Boolean).join(', '), l.website, day(l.submitted_at)]}>
            {l.status !== 'approved' && <Act look="main" disabled={s.busy === l.id} onClick={() => set(l, 'approved', `${l.name} is showing in the directory.`)}>Approve</Act>}
            {l.status === 'pending' && <Act disabled={s.busy === l.id} onClick={() => set(l, 'rejected', 'Turned down.')}>Turn down</Act>}
            {l.status === 'approved' && <Act disabled={s.busy === l.id} onClick={() => set(l, 'removed', `${l.name} is hidden.`)}>Hide</Act>}
          </Row>
        ))}
      </List>
    </AdminPage>
  )
}
