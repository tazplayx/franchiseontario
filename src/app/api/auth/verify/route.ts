import { NextRequest, NextResponse } from 'next/server'
import { sbSelect, sbUpdate } from '@/lib/supabase-server'
import { accountByEmail, activate, domainMatches, hasActiveOwner, passwordMark, publicSession, sendNotice, signIn, tellAdmin, waitingLeads } from '@/lib/server/accounts'
import { getListing, seedListing } from '@/lib/server/listings'
import { siteUrl } from '@/lib/server/mailer'
import { checkToken, tokenEmail } from '@/lib/server/tokens'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

/** The link in the "Confirm your email" message ends here. A press on the page sends it, so mail scanners can't. */
export async function POST(req: NextRequest) {
  try {
    const { token } = (await req.json().catch(() => ({}))) as { token?: string }
    const account = await accountByEmail(tokenEmail(token))
    if (!account || checkToken('verify', token, passwordMark(account)) !== account.email) {
      return NextResponse.json({ error: 'This link has expired or was already replaced by a newer one.' }, { status: 400 })
    }
    if (account.status !== 'unverified') return NextResponse.json({ ok: true, status: account.status, already: true })

    const claims = await sbSelect<{ id: string; message: string | null }>('claims',
      `franchise_id=eq.${encodeURIComponent(account.franchise_id)}&claimant_email=eq.${encodeURIComponent(account.email)}&status=eq.unconfirmed&order=submitted_at.desc&limit=1&select=id,message`)
    const listing = await getListing(account.franchise_id)
    const isClaim = claims.length > 0 || !!seedListing(account.franchise_id)
    const owned = await hasActiveOwner(account.franchise_id, account.id)
    const proven = !owned && (!isClaim || domainMatches(account.email, listing?.website ?? ''))

    if (claims[0]) await sbUpdate('claims', `id=eq.${encodeURIComponent(claims[0].id)}`, { status: 'pending' })
    if (proven) {
      await activate(account)
      account.status = 'active'
      const waiting = await waitingLeads(account.franchise_id)
      await sendNotice(account.email, `Your ${account.franchise_name} account is ready`,
        [`Hi ${account.name},`, waiting ? `${waiting === 1 ? 'One enquiry is' : `${waiting} enquiries are`} waiting in your dashboard.` : 'New enquiries will show in your dashboard, and we\'ll email you when one arrives.'],
        { href: `${siteUrl()}/dashboard`, label: 'Open your dashboard' })
      await tellAdmin(`${account.franchise_name} joined`, [`${account.name} (${account.email}) confirmed their address and ${isClaim ? 'claimed the page. Their email is at the brand\'s own web domain, so it was approved automatically.' : 'added a new franchise.'}`], '/admin/users', account.email)
    } else {
      await sbUpdate('accounts', `id=eq.${encodeURIComponent(account.id)}`, { status: 'pending' })
      account.status = 'pending'
      await tellAdmin(`Check a claim: ${account.franchise_name}`,
        [`${account.name} (${account.email}) wants to manage ${account.franchise_name}.`, owned ? 'This page already has an owner, so decide who should have it.' : 'Their email is not at the brand\'s web domain, so please check that they work there.', claims[0]?.message ? `They wrote: ${claims[0].message}` : ''].filter(Boolean),
        '/admin/claims', account.email)
    }
    const res = NextResponse.json({ ok: true, status: account.status, session: publicSession(account) })
    await signIn(res, account.email)
    return res
  } catch (err) {
    console.error('[verify]', err)
    return NextResponse.json({ error: 'We couldn\'t confirm your address just now. Please try again.' }, { status: 500 })
  }
}
