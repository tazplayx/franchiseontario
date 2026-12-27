'use client'

import { useState } from 'react'
import { Act, AdminPage, day, has, List, Pick, Row, Search, STAGE_NAMES, Tag, useAdmin } from '@/components/admin/kit'

interface Lead {
  id: string; franchiseName: string; name: string; email: string; phone: string; city: string; investmentBudget: string | null
  timeline: string; message: string; status: string; submittedAt: string; brandStatus: string; brandNotifiedAt: string | null; unlockedAt: string | null
}

const where = (l: Lead): [string, 'green' | 'amber' | 'gray'] =>
  l.unlockedAt ? ['Brand has it', 'green'] : l.brandStatus === 'member' ? ['In the brand\'s account', 'green']
    : l.brandStatus === 'invited' || l.brandNotifiedAt ? ['Brand invited to join', 'amber'] : ['Brand hasn\'t joined', 'gray']

export default function AdminLeads() {
  const s = useAdmin<Lead[]>('/api/admin/leads')
  const [q, setQ] = useState('')
  const [stage, setStage] = useState('all')
  const [sure, setSure] = useState('')
  const rows = (s.data ?? []).filter((l) => (stage === 'all' || l.status === stage) && has(q, l.name, l.email, l.franchiseName, l.city))
  const at = (l: Lead) => `/api/admin/leads?id=${encodeURIComponent(l.id)}`
  const stages = Object.entries(STAGE_NAMES)

  return (
    <AdminPage title="Enquiries" intro={s.data ? `${s.data.length} in total` : undefined} state={s}
      tools={<div className="flex gap-2"><Search value={q} onChange={setQ} /><Pick label="Show stage" value={stage} onChange={setStage} options={[['all', 'All stages'], ...stages]} /></div>}>
      <List empty="No enquiries here.">
        {rows.map((l) => {
          const [text, tone] = where(l)
          return (
            <Row key={l.id} title={`${l.name}, for ${l.franchiseName}`} tags={<Tag tone={tone}>{text}</Tag>}
              lines={[[l.email, l.phone].filter(Boolean).join(', '), [l.city, l.investmentBudget, l.timeline].filter(Boolean).join(', '), l.message, day(l.submittedAt)]}>
              <Pick label={`Stage for ${l.name}`} value={l.status} onChange={(status) => s.act(l.id, at(l), { status })} options={stages} />
              {sure === l.id
                ? <Act look="main" disabled={s.busy === l.id} onClick={() => s.act(l.id, at(l), undefined, 'DELETE', 'Enquiry deleted.')}>Delete for good</Act>
                : <Act onClick={() => setSure(l.id)}>Delete</Act>}
            </Row>
          )
        })}
      </List>
    </AdminPage>
  )
}
