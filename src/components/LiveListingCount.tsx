import { getListingCards } from '@/lib/server/listings'

/** Number of listings a visitor can really open. */
export async function LiveListingCount({ className }: { className?: string }) {
  return <span className={className}>{(await getListingCards()).length}</span>
}
