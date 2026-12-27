'use client'
/**
 * Saved franchises. Kept on this device for everyone; also in the buyer's account once they sign in
 * (the account page calls syncWishlist, which joins the two lists).
 */
const KEY = 'fo_wishlist_v1'
const SIGNED_IN = 'fo_buyer_on'

function write(ids: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)) } catch { /* private browsing */ }
  window.dispatchEvent(new Event('fo_wishlist_change'))
}

export function getWishlist(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : []
  } catch { return [] }
}

export const isWishlisted = (id: string): boolean => getWishlist().includes(id)
export const getWishlistCount = (): number => getWishlist().length

function send(change: { add?: string[]; remove?: string[] }): Promise<string[] | null> {
  return fetch('/api/buyer/saved', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => (d ? (d.saved as string[]) : null)).catch(() => null)
}

function signedIn(): boolean {
  try { return localStorage.getItem(SIGNED_IN) === '1' } catch { return false }
}

export function toggleWishlist(id: string): boolean {
  const list = getWishlist()
  const saved = !list.includes(id)
  write(saved ? [...list, id] : list.filter((x) => x !== id))
  if (signedIn()) void send(saved ? { add: [id] } : { remove: [id] })
  return saved
}

/** After sign-in: put this device's list in the account, and the account's list on this device. */
export async function syncWishlist(): Promise<void> {
  try { localStorage.setItem(SIGNED_IN, '1') } catch { /* private browsing */ }
  const all = await send({ add: getWishlist() })
  if (all) write(all)
}

/** The account's list, as just read from the server, becomes the list on this device. */
export function takeWishlist(ids: string[]): void {
  try { localStorage.setItem(SIGNED_IN, '1') } catch { /* private browsing */ }
  write(ids)
}

/** After sign-out, leave nothing of the account on a shared device. */
export function forgetWishlist(): void {
  try { localStorage.removeItem(SIGNED_IN); localStorage.removeItem(KEY) } catch { /* private browsing */ }
  window.dispatchEvent(new Event('fo_wishlist_change'))
}
