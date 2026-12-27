import { ImageResponse } from 'next/og'
import { ASK, investmentLabel, known } from '@/data/clean'
import { getListing } from '@/lib/server/listings'

export const runtime = 'nodejs'
export const revalidate = 3600
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image({ params }: { params: { id: string } }) {
  const franchise = await getListing(params.id)

  const dmSans = await fetch(
    new URL('https://fonts.gstatic.com/s/dmsans/v15/rP2Hp2ywxg089UriCZOIHQ.woff2')
  ).then((res) => res.arrayBuffer()).catch(() => null)

  const fontFamily = dmSans ? 'DM Sans' : 'system-ui, -apple-system, sans-serif'
  const fonts = dmSans ? [{ name: 'DM Sans', data: dmSans, style: 'normal' as const, weight: 900 as const }] : []

  if (!franchise) {
    return new ImageResponse(
      (
        <div style={{ background: '#00228e', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily }}>
          <span style={{ color: '#fff', fontSize: 48, fontWeight: 900 }}>FranchiseOntario.com</span>
        </div>
      ),
      { ...size, fonts }
    )
  }

  const category = franchise.category
  const fee = known(franchise.financials.franchiseFee) ? franchise.financials.franchiseFee : ASK
  const investment = investmentLabel(franchise)
  const locations = franchise.locations ?? 0

  return new ImageResponse(
    (
      <div
        style={{
          background: '#00228e',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          padding: '60px 72px',
          fontFamily,
        }}
      >
        {/* Top: site brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, background: '#ff000d', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 900, color: '#fff' }}>F</div>
          <span style={{ color: '#9ca3af', fontSize: 15, fontWeight: 600 }}>FranchiseOntario.com</span>
        </div>

        {/* Centre: franchise info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, justifyContent: 'center' }}>
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: 16,
              background: franchise.logoBg || '#ff000d',
              color: franchise.logoColor || '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 32,
              fontWeight: 900,
            }}
          >
            {franchise.logoInitials || franchise.name.charAt(0)}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ background: '#1e3a5f', color: '#93c5fd', fontSize: 13, fontWeight: 700, padding: '4px 12px', borderRadius: 20 }}>
                {category}
              </span>
              {franchise.tier === 'enterprise' && (
                <span style={{ background: '#7c3aed', color: '#ddd6fe', fontSize: 13, fontWeight: 700, padding: '4px 12px', borderRadius: 20 }}>
                  Enterprise
                </span>
              )}
            </div>
            <h1 style={{ color: '#fff', fontSize: 56, fontWeight: 900, margin: 0, lineHeight: 1.1 }}>
              {franchise.name}
            </h1>
            {franchise.tagline && (
              <p style={{ color: '#9ca3af', fontSize: 22, margin: 0, lineHeight: 1.4 }}>
                {franchise.tagline}
              </p>
            )}
          </div>
        </div>

        {/* Bottom: key stats */}
        <div style={{ display: 'flex', gap: 40, borderTop: '1px solid #1f2937', paddingTop: 28, width: '100%' }}>
          {[
            { label: 'Franchise Fee', value: fee },
            { label: 'Investment', value: investment },
            { label: 'Canadian Locations', value: locations > 0 ? String(locations) : ASK },
          ].map((stat) => (
            <div key={stat.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ color: '#6b7280', fontSize: 13, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stat.label}</span>
              <span style={{ color: '#fff', fontSize: 22, fontWeight: 800 }}>{stat.value}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts }
  )
}
