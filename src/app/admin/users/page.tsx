'use client'

import { useState } from 'react'
import { Act, AdminPage, day, has, List, Pick, Row, Search, Tag, useAdmin } from '@/components/admin/kit'

interface Account {
  id: string; franchise_id: string; franchise_name: string; name: string; email: string; title: string | null; tier: string; status: string
  verified_at: string | null; registered_at: string; paying: string[]
}
const TIERS = [['basic', 'Basic'], ['premium', 'Premium'], ['enterprise', 'Enterprise']] as const

export default function AdminAccounts() {
  const s = useAdmin<Account[]>('/api/admin/accounts')
  const [q, setQ] = useState('')
  const [show, setShow] = useState('all')
  const [sure, setSure] = useState('')
  const rows = (s.data ?? []).filter((a) => (show === 'all' || (show === 'paying' ? a.paying.length > 0 : a.status === show)) && has(q, a.name, a.email, a.franchise_name))

  return (
    <AdminPage title="Accounts" intro="People who manage a brand's page." state={s}
      tools={<div className="flex gap-2"><Search value={q} onChange={setQ} /><Pick label="Show" value={show} onChange={setShow} options={[['all', 'All'], ['active', 'Active'], ['pending', 'Waiting for approval'], ['unverified', 'Email not confirmed'], ['paying', 'Paying']]} /></div>}>
      <List empty="No accounts here.">
        {rows.map((a) => {
          const to = `/api/admin/accounts?id=${encodeURIComponent(a.id)}`
          const act = (body: unknown, done: string, method = 'PATCH') => s.act(a.id, to, body, method, done)
          return (
            <Row key={a.id} title={a.name} tags={<><Tag tone={a.status === 'active' ? 'green' : 'amber'}>{a.status === 'active' ? 'Active' : a.status === 'unverified' ? 'Email not confirmed' : 'Waiting for approval'}</Tag>{a.paying.length > 0 && <Tag tone="green">Paying</Tag>}</>}
              lines={[<a key="f" href={`/directory/${a.franchise_id}`} className="hover:underline">{a.franchise_name}{a.title ? `, ${a.title}` : ''}</a>, a.email, `Joined ${day(a.registered_at)}${a.status === 'active' && !a.verified_at ? '. From before we checked email addresses: make sure this person works for the brand.' : ''}`]}>
              <Pick label={`Plan for ${a.name}`} value={a.tier} onChange={(tier) => act({ action: 'tier', tier }, 'Plan changed here only. Stripe still charges the old one, if any.')} options={TIERS} />
              {a.status === 'pending' && <Act look="main" disabled={s.busy === a.id} onClick={() => act({ action: 'approve' }, 'Approved.')}>Approve</Act>}
              {a.status === 'active' && <Act disabled={s.busy === a.id} onClick={() => act({ action: 'suspend' }, 'Access taken away until you approve it again.')}>Take access away</Act>}
              {a.status !== 'unverified' && <Act disabled={s.busy === a.id} onClick={() => act({ action: 'reset' }, `Password link sent to ${a.email}.`)}>Send password link</Act>}
              {sure === a.id
                ? <Act look="main" disabled={s.busy === a.id} onClick={() => act(undefined, 'Account deleted.', 'DELETE')}>Delete for good</Act>
                : <Act onClick={() => setSure(a.id)}>Delete</Act>}
            </Row>
          )
        })}
      </List>
    </AdminPage>
  )
}
