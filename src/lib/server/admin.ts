import { NextRequest, NextResponse } from 'next/server'
import { ADMIN_COOKIE, verifyAdminToken } from '@/lib/admin-session'

/**
 * Every admin route checks the session itself as well as in middleware,
 * so a routing mistake cannot expose data. Returns a response to send back, or null when allowed.
 */
export async function requireAdmin(req: NextRequest): Promise<NextResponse | null> {
  if (await verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value)) return null
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}
