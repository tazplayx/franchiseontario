import { NextRequest, NextResponse } from 'next/server'
import { sbSelect, sbUpdate, supabaseConfigured } from '@/lib/supabase-server'
import { accountByEmail, activate, hasActiveOwner, sendNotice, waitingLeads } from '@/lib/server/accounts'
import { requireAdmin } from '@/lib/server/admin'
import { siteUrl } from '@/lib/server/mailer'

export const dynamic = 'force-dynamic'

const STATUSES = ['pending', 'approved', 'rejected']
interface ClaimRow { id: string; franchise_id: string; franchise_name: string; claimant_name: string; claimant_email: string; status: string }

// GET: admin, list claims whose email was confirmed (optionally ?status=pending)
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    if (!supabaseConfigured()) return NextResponse.json([])
    const status = req.nextUrl.searchParams.get('status') ?? ''
    return NextResponse.json(await sbSelect('claims', `${STATUSES.includes(status) ? `status=eq.${status}` : 'status=neq.unconfirmed'}&order=submitted_at.desc`))
  } catch (err) {
    console.error('[claims GET]', err)
    return NextResponse.json({ error: 'Failed to fetch claims' }, { status: 500 })
  }
}

// PATCH: admin, approve or reject a claim  ?id=xxx { status, replaceOwner? }
export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const id = req.nextUrl.searchParams.get('id') ?? ''
    const { status, replaceOwner } = (await req.json().catch(() => ({}))) as { status?: string; replaceOwner?: boolean }
    if (status !== 'approved' && status !== 'rejected') return NextResponse.json({ error: 'Choose approve or reject' }, { status: 400 })
    const [claim] = await sbSelect<ClaimRow>('claims', `id=eq.${encodeURIComponent(id)}&select=*`)
    if (!claim) return NextResponse.json({ error: 'Claim not found' }, { status: 404 })
    if (claim.status === 'unconfirmed') return NextResponse.json({ error: 'This person has not confirmed their email address yet' }, { status: 409 })
    const account = await accountByEmail(claim.claimant_email)
    const mine = account && account.franchise_id === claim.franchise_id ? account : null

    if (status === 'approved') {
      if (!mine) return NextResponse.json({ error: 'This claim has no account behind it. Ask the person to claim the page again.' }, { status: 409 })
      if (await hasActiveOwner(claim.franchise_id, mine.id)) {
        if (!replaceOwner) return NextResponse.json({ error: 'This page already has an owner.', hasOwner: true }, { status: 409 })
        await sbUpdate('accounts', `franchise_id=eq.${encodeURIComponent(claim.franchise_id)}&status=eq.active&id=neq.${encodeURIComponent(mine.id)}`, { status: 'pending' })
      }
      await activate(mine)
      const waiting = await waitingLeads(claim.franchise_id)
      await sendNotice(mine.email, `You can now manage ${claim.franchise_name}`,
        [`Hi ${claim.claimant_name},`, `We've approved your claim. ${waiting ? `${waiting === 1 ? 'One enquiry is' : `${waiting} enquiries are`} waiting in your dashboard.` : 'New enquiries will show in your dashboard.'}`],
        { href: `${siteUrl()}/dashboard`, label: 'Open your dashboard' })
    } else {
      if (mine?.status === 'active') await sbUpdate('accounts', `id=eq.${encodeURIComponent(mine.id)}`, { status: 'pending' })
      if (claim.status === 'pending') {
        await sendNotice(claim.claimant_email, `Your claim for ${claim.franchise_name}`,
          [`Hi ${claim.claimant_name},`, `We couldn't confirm that you work for ${claim.franchise_name}, so we haven't approved the claim. If you do, write to us from your company address through the support page.`],
          { href: `${siteUrl()}/support`, label: 'Contact support' })
      }
    }
    await sbUpdate('claims', `id=eq.${encodeURIComponent(id)}`, { status })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[claims PATCH]', err)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}
