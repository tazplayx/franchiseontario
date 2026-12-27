'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const PAGES = [
  ['/admin/dashboard', 'Overview'], ['/admin/franchises', 'New listings'], ['/admin/claims', 'Claims'], ['/admin/leads', 'Enquiries'],
  ['/admin/brands', 'Brand contacts'], ['/admin/ads', 'Advertising'], ['/admin/listings', 'Listings'], ['/admin/users', 'Accounts'],
  ['/admin/tickets', 'Messages'], ['/admin/seo', 'Search'],
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  if (path === '/admin') return <>{children}</>
  return (
    <div className="bg-gray-50 min-h-screen">
      <nav aria-label="Admin" className="bg-gray-900">
        <div className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {PAGES.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={`whitespace-nowrap px-3 py-3 text-sm font-semibold border-b-2 ${path === href ? 'text-white border-red-500' : 'text-gray-300 hover:text-white border-transparent'}`}>{label}</Link>
          ))}
        </div>
      </nav>
      {children}
    </div>
  )
}
