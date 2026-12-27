import type { Metadata } from 'next'
import DirectoryBrowser from '@/components/DirectoryBrowser'
import { getListingCards } from '@/lib/server/listings'

export const metadata: Metadata = {
  title: 'Franchise Directory: Compare Ontario and Canada-Wide Brands',
  description: 'Search franchises by category, starting cost and the part of Ontario where you want to open. See fees, compare brands and send an enquiry for free.',
  alternates: { canonical: 'https://www.franchiseontario.com/directory' },
}

export default async function DirectoryPage() {
  return <DirectoryBrowser listings={await getListingCards()} />
}
