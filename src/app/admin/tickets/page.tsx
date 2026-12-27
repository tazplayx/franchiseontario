'use client'

import { useState } from 'react'
import { Act, AdminPage, day, List, Pick, Row, Tag, useAdmin } from '@/components/admin/kit'

interface Ticket { id: string; name: string; email: string; category: string; subject: string; message: string; status: string; submitted_at: string }

export default function AdminTickets() {
  const s = useAdmin<Ticket[]>('/api/tickets')
  const [show, setShow] = useState('Open')
  return (
    <AdminPage title="Messages" intro="Sent through the support page and brand accounts." state={s}
      tools={<Pick label="Show" value={show} onChange={setShow} options={[['Open', 'Open'], ['Resolved', 'Done'], ['all', 'All']]} />}>
      <List empty="No messages here.">
        {(s.data ?? []).filter((t) => show === 'all' || t.status === show).map((t) => (
          <Row key={t.id} title={t.subject} tags={<Tag tone={t.status === 'Open' ? 'amber' : 'green'}>{t.category}</Tag>} lines={[`${t.name}, ${t.email}`, t.message, day(t.submitted_at)]}>
            <a href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: ${t.subject}`)}`} className="border border-gray-300 rounded-lg px-3 py-2 text-sm font-semibold">Reply</a>
            <Act disabled={s.busy === t.id} onClick={() => s.act(t.id, `/api/tickets?id=${encodeURIComponent(t.id)}`, { status: t.status === 'Open' ? 'Resolved' : 'Open' })}>{t.status === 'Open' ? 'Mark done' : 'Open again'}</Act>
          </Row>
        ))}
      </List>
    </AdminPage>
  )
}
