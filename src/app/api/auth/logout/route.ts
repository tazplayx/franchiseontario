import { NextResponse } from 'next/server'
import { FRANCHISOR_COOKIE } from '@/lib/franchisor-session'

export const dynamic = 'force-dynamic'

export async function POST() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(FRANCHISOR_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 })
  res.cookies.set('fo_brand', '', { secure: true, sameSite: 'lax', path: '/', maxAge: 0 })
  return res
}
