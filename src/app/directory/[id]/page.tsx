import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import JsonLd from '@/components/JsonLd'
import ClientListingBody from '@/components/ClientListingBody'
import { investmentLabel, known } from '@/data/clean'
import { franchises } from '@/data/franchises'
import { getListing, getListingCards } from '@/lib/server/listings'

const BASE = 'https://www.franchiseontario.com'

type Props = { params: { id: string } }

export const dynamicParams = true
export const revalidate = 300

export async function generateStaticParams() {
  return franchises.map((f) => ({ id: f.id }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await getListing(params.id)
  if (!f) return { title: 'Listing not found', robots: { index: false } }
  const facts = [
    known(f.financials.franchiseFee) && `${f.financials.franchiseFee} franchise fee`,
    known(f.financials.royaltyRate) && `${f.financials.royaltyRate} royalty`,
    known(investmentLabel(f)) && `total investment ${investmentLabel(f)}`,
    f.locations > 0 && `${f.locations} Canadian locations`,
  ].filter(Boolean)
  const description = facts.length
    ? `${f.name} franchise details for Ontario buyers: ${facts.join(', ')}. Send an enquiry for free.`
    : `What to know about the ${f.name} franchise in Ontario, and a free way to send the brand an enquiry.`
  const title = `${f.name} Franchise: Investment, Fees and Profile`
  return {
    title,
    description,
    alternates: { canonical: `${BASE}/directory/${f.id}` },
    openGraph: { title, description, url: `${BASE}/directory/${f.id}` },
  }
}

export default async function FranchiseProfilePage({ params }: Props) {
  const f = await getListing(params.id)
  if (!f) notFound()

  const cards = await getListingCards()
  const related = cards.filter((c) => c.id !== f.id && c.category === f.category).sort((a, b) => a.rank - b.rank).slice(0, 4)

  const organization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${BASE}/directory/${f.id}`,
    name: f.name,
    description: f.description,
    ...(f.website ? { url: f.website } : {}),
    ...(f.established > 0 ? { foundingDate: String(f.established) } : {}),
  }
  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE },
      { '@type': 'ListItem', position: 2, name: 'Directory', item: `${BASE}/directory` },
      { '@type': 'ListItem', position: 3, name: f.name, item: `${BASE}/directory/${f.id}` },
    ],
  }

  return (
    <>
      <JsonLd data={organization} />
      <JsonLd data={breadcrumbs} />
      <ClientListingBody listing={f} related={related} />
    </>
  )
}
