'use client'

import { useState } from 'react'
import { Act, AdminPage, day, has, List, Row, Search, Tag, useAdmin } from '@/components/admin/kit'
import { Notice } from '@/components/ui/form'

interface Brand { id: string; name: string; waiting: number; last: string; email: string; optedOut: boolean; invites: number; lastInvite: string | null }
interface Data { invitesOn: boolean; mailingAddressSet: boolean; brands: Brand[] }

export default function AdminBrands() {
  const s = useAdmin<Data>('/api/admin/brands')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Record<string, string>>({})
  const d = s.data

  return (
    <AdminPage title="Brand contacts" intro="Brands that have enquiries waiting but haven't joined." state={s} tools={<Search value={q} onChange={setQ} />}>
      {d && !d.mailingAddressSet && <Notice kind="info">Invitations can&apos;t go out yet. Canadian law says they need your business mailing address: add it in Vercel as BUSINESS_MAILING_ADDRESS.</Notice>}
      {d && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold text-gray-900">Automatic invitations are {d.invitesOn ? 'on' : 'off'}</p>
            <p className="text-sm text-gray-600">When on, a brand that hasn&apos;t joined gets an email saying an enquiry is waiting. It never includes the buyer&apos;s details.</p>
          </div>
          <Act look={d.invitesOn ? 'plain' : 'main'} disabled={s.busy === 'switch' || (!d.invitesOn && !d.mailingAddressSet)} onClick={() => s.act('switch', '/api/admin/settings', { leadInvites: !d.invitesOn })}>Turn {d.invitesOn ? 'off' : 'on'}</Act>
        </div>
      )}
      <List empty="No brand is waiting.">
        {(d?.brands ?? []).filter((b) => has(q, b.name, b.email)).map((b) => {
          const email = edit[b.id] ?? b.email
          return (
            <Row key={b.id} title={b.name} tags={b.optedOut ? <Tag tone="red">Unsubscribed</Tag> : <Tag tone="amber">{b.waiting} waiting</Tag>}
              lines={[`Latest enquiry ${day(b.last)}`, b.invites ? `Invited ${b.invites} time${b.invites > 1 ? 's' : ''}, last on ${day(b.lastInvite)}` : 'Not invited yet']}>
              <input type="email" aria-label={`Email for ${b.name}`} placeholder="Franchise contact email" value={email} onChange={(e) => setEdit({ ...edit, [b.id]: e.target.value })} className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-60 max-w-full" />
              {email !== b.email
                ? <Act look="main" disabled={s.busy === b.id} onClick={() => s.act(b.id, '/api/admin/brands', { franchiseId: b.id, email }, 'POST', 'Address saved.')}>Save</Act>
                : <Act disabled={s.busy === b.id || !b.email || b.optedOut || !d?.mailingAddressSet} onClick={() => s.act(b.id, '/api/admin/brands', { franchiseId: b.id, invite: true }, 'POST')}>Send invitation</Act>}
            </Row>
          )
        })}
      </List>
    </AdminPage>
  )
}
