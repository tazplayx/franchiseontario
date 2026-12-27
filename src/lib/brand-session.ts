'use client'

import { useEffect, useState } from 'react'

export interface BrandSession {
  franchiseId: string
  franchiseName: string
  email: string
  name: string
  tier: 'basic' | 'premium' | 'enterprise'
  status: 'active' | 'pending' | 'suspended'
}

/** Who is signed in to a brand account, as the server sees it. Visitors without a sign-in cost no request. */
export async function brandSession(): Promise<BrandSession | null> {
  if (!/(^|;\s*)fo_brand=1/.test(document.cookie)) return null
  const res = await fetch('/api/auth/login', { cache: 'no-store' })
  if (!res.ok) throw new Error('account')
  return ((await res.json()) as { session: BrandSession | null }).session
}

export async function brandSignOut(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
}

export function useBrandSession(): BrandSession | null {
  const [session, setSession] = useState<BrandSession | null>(null)
  useEffect(() => { brandSession().then(setSession).catch(() => {}) }, [])
  return session
}
