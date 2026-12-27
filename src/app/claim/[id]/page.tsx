import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ClaimForm from '@/components/ClaimForm'
import { getListing } from '@/lib/server/listings'

type Props = { params: { id: string } }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await getListing(params.id)
  return { title: f ? `Claim ${f.name}` : 'Listing not found', robots: { index: false } }
}

function host(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}

export default async function ClaimPage({ params }: Props) {
  const f = await getListing(params.id)
  if (!f) notFound()
  return <ClaimForm listing={{ id: f.id, name: f.name, siteHost: host(f.website) }} hasOwner={!!f.isMember} />
}
