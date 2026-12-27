import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Your saved franchises', robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children
}
