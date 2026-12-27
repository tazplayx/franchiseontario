import { sbInsert, sbSelect } from '@/lib/supabase-server'

/**
 * True when `key` has been used fewer than `max` times in the last `minutes`, and counts this use.
 * Kept in the database because each request may run on a different server.
 * If the check itself fails it lets the request through, so a database hiccup never blocks a real person.
 */
export async function allow(key: string, max: number, minutes: number): Promise<boolean> {
  try {
    const since = new Date(Date.now() - minutes * 60000).toISOString()
    const rows = await sbSelect('rate_events', `key=eq.${encodeURIComponent(key)}&created_at=gt.${encodeURIComponent(since)}&select=id&limit=${max}`)
    if (rows.length >= max) return false
    await sbInsert('rate_events', { key })
    return true
  } catch (err) {
    console.error('[rate-limit]', err)
    return true
  }
}
