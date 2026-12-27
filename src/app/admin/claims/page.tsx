'use client'

import { useState } from 'react'
import { Act, AdminPage, day, List, Pick, Row, Tag, useAdmin } from '@/components/admin/kit'

interface Claim {
  id: string; franchise_id: string; franchise_name: string; claimant_name: string; claimant_email: string; claimant_title?: string | null
  claimant_phone?: string | null; notes?: string | null; message?: string | null; status: string; submitted_at: string
}

export default function AdminClaims() {
  const s = useAdmin<Claim[]>('/api/claims')
  const [show, setShow] = useState('pending')
  const [replace, setReplace] = useState<string | null>(null)

  const decide = async (c: Claim, status: string, replaceOwner = false) => {
    const r = await s.act(c.id, `/api/claims?id=${encodeURIComponent(c.id)}`, { status, replaceOwner }, 'PATCH', status === 'approved' ? `${c.claimant_name} can now manage ${c.franchise_name}.` : 'Claim turned down.')
    setReplace(!r.ok && r.data.hasOwner ? c.id : null)
  }
  const rows = (s.data ?? []).filter((c) => show === 'all' || c.status === show)

  return (
    <AdminPage title="Claims" intro="People who say they work for a brand. Check before you approve: they get its page and its enquiries." state={s}
      tools={<Pick label="Show" value={show} onChange={setShow} options={[['pending', 'Waiting for you'], ['approved', 'Approved'], ['rejected', 'Turned down'], ['all', 'All']]} />}>
      <List empty="No claims here.">
        {rows.map((c) => (
          <Row key={c.id} title={c.franchise_name} tags={<Tag tone={c.status === 'approved' ? 'green' : c.status === 'pending' ? 'amber' : 'red'}>{c.status === 'pending' ? 'Waiting' : c.status === 'approved' ? 'Approved' : 'Turned down'}</Tag>}
            lines={[`${c.claimant_name}${c.claimant_title ? `, ${c.claimant_title}` : ''}`, [c.claimant_email, c.claimant_phone].filter(Boolean).join(', '), c.notes || c.message, day(c.submitted_at)]}>
            <a href={`/directory/${c.franchise_id}`} target="_blank" className="border border-gray-300 rounded-lg px-3 py-2 text-sm font-semibold">See page</a>
            {replace === c.id
              ? <Act look="main" disabled={s.busy === c.id} onClick={() => decide(c, 'approved', true)}>Replace the current owner</Act>
              : c.status !== 'approved' && <Act look="main" disabled={s.busy === c.id} onClick={() => decide(c, 'approved')}>Approve</Act>}
            {c.status !== 'rejected' && <Act disabled={s.busy === c.id} onClick={() => decide(c, 'rejected')}>{c.status === 'approved' ? 'Take access away' : 'Turn down'}</Act>}
          </Row>
        ))}
      </List>
    </AdminPage>
  )
}
