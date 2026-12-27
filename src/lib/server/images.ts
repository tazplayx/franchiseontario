import { NextResponse } from 'next/server'

/** Serves a picture kept in the database. Only real picture types go out, and never as something a browser would run. */
export function imageResponse(stored: string | null | undefined, seconds = 86400): NextResponse {
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+=*)$/.exec(stored ?? '')
  if (m) {
    return new NextResponse(new Uint8Array(Buffer.from(m[2], 'base64')), {
      headers: {
        'Content-Type': m[1],
        'Cache-Control': `public, max-age=${seconds}, s-maxage=${seconds}, stale-while-revalidate=${seconds}`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    })
  }
  if (/^https:\/\//i.test(stored ?? '')) return NextResponse.redirect(stored as string, 302)
  return new NextResponse('Not found', { status: 404 })
}
