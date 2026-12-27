/**
 * The only place that sends email.
 *
 * Safety: outside the live site nothing is sent, unless EMAIL_REDIRECT_TO is set, in which case
 * every message goes to that one address. A preview or a test can therefore never email a real brand.
 */
export interface Mail {
  to: string
  subject: string
  html: string
  text?: string
  replyTo?: string
  from?: string
  headers?: Record<string, string>
}

export type MailResult = { sent: true } | { sent: false; reason: 'not-configured' | 'not-live' | 'failed' }

const FROM = 'FranchiseOntario <noreply@franchiseontario.com>'

function isLive(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === 'production'
  return process.env.NODE_ENV === 'production'
}

export async function sendMail(mail: Mail): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.warn('[mail] RESEND_API_KEY is not set, nothing sent')
    return { sent: false, reason: 'not-configured' }
  }
  const redirect = process.env.EMAIL_REDIRECT_TO
  if (!redirect && !isLive()) {
    console.warn('[mail] Not the live site, nothing sent')
    return { sent: false, reason: 'not-live' }
  }
  try {
    const res = await fetch(`${process.env.RESEND_API_URL ?? 'https://api.resend.com'}/emails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from: mail.from ?? FROM,
        to: [redirect || mail.to],
        subject: (redirect ? `[test, for ${mail.to}] ` : '') + mail.subject.replace(/[\r\n]+/g, ' ').slice(0, 200),
        html: mail.html,
        ...(mail.text ? { text: mail.text } : {}),
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        ...(mail.headers ? { headers: mail.headers } : {}),
      }),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    })
    if (res.ok) return { sent: true }
    console.error('[mail] Refused by the email service:', res.status)
  } catch (err) {
    console.error('[mail] Could not reach the email service:', err instanceof Error ? err.name : 'error')
  }
  return { sent: false, reason: 'failed' }
}

export function adminEmail(): string {
  return process.env.ADMIN_EMAIL ?? ''
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.franchiseontario.com').replace(/\/$/, '')
}
