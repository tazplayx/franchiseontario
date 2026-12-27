'use client'
import type { Franchise } from '@/data/categories'

export type IndexItem = Pick<Franchise, 'id' | 'name' | 'category' | 'tagline' | 'city' | 'logoUrl' | 'logoBg' | 'logoColor' | 'logoInitials'>

let loading: Promise<IndexItem[]> | null = null

/** Every listing's name, loaded once per visit and only when something on the page needs it. */
export function listingIndex(): Promise<IndexItem[]> {
  loading ??= fetch('/api/listings?view=index')
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<IndexItem[]> })
    .catch(() => { loading = null; return [] })
  return loading
}
