import { esc, line } from './security'
import { siteUrl } from './mailer'
import { formatCad } from '@/lib/ad-slots'
import { LEAD_PRICE_CENTS } from '@/lib/franchisor-account'
import { PLANS } from '@/lib/stripe'

export interface LeadDetails {
  id: string
  franchiseId: string
  franchiseName: string
  name: string
  email: string
  phone: string
  city: string
  investmentBudget: string
  timeline: string
  message: string
}

const P = 'margin:0 0 14px;font-size:15px;line-height:1.6;color:#0a1428'

function shell(title: string, body: string, footer: string): string {
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto">
  <div style="background:#00228e;padding:20px 26px;border-radius:10px 10px 0 0">
    <div style="color:#fff;font-weight:800;font-size:17px">${esc(title)}</div>
    <div style="color:#c7d2fe;font-size:12px;margin-top:3px">FranchiseOntario.com</div>
  </div>
  <div style="background:#fff;padding:26px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 10px 10px">
    ${body}
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:22px 0 14px" />
    <p style="margin:0;font-size:12px;color:#64748b;line-height:1.6">${footer}</p>
  </div>
</div>`
}

function rows(items: [string, string][]): string {
  const cells = items
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:7px 12px 7px 0;color:#64748b;vertical-align:top;width:130px">${esc(k)}</td><td style="padding:7px 0;color:#0a1428;font-weight:600;white-space:pre-wrap">${esc(v)}</td></tr>`)
    .join('')
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:0 0 18px">${cells}</table>`
}

const button = (href: string, label: string) =>
  `<p style="margin:0 0 18px"><a href="${esc(href)}" style="display:inline-block;background:#d6000b;color:#fff;padding:13px 24px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px">${esc(label)}</a></p>`

const plain = (s: string) => `${s}\n`

export const priceLine = () =>
  `Opening a buyer's contact details costs ${formatCad(LEAD_PRICE_CENTS)} per enquiry on the free plan, and is included with Premium ($${PLANS.premium.priceCAD} a month) and Enterprise ($${PLANS.enterprise.priceCAD} a month).`

/** A signed-up brand has a new enquiry. */
export function memberLeadEmail(lead: LeadDetails, included: boolean) {
  const url = `${siteUrl()}/dashboard?tab=leads`
  const summary: [string, string][] = included
    ? [['Name', lead.name], ['Email', lead.email], ['Phone', lead.phone], ['City', lead.city], ['Budget', lead.investmentBudget], ['Timeline', lead.timeline], ['Message', lead.message]]
    : [['City', lead.city], ['Budget', lead.investmentBudget], ['Timeline', lead.timeline]]
  const intro = `Someone is interested in opening a ${lead.franchiseName} franchise.`
  const next = included
    ? 'You can reply to this email to write to them directly.'
    : `Their name, contact details and message are in your dashboard. ${priceLine()}`
  return {
    subject: `New enquiry about ${line(lead.franchiseName, 80)}`,
    html: shell('You have a new enquiry',
      `<p style="${P}">${esc(intro)}</p>${rows(summary)}<p style="${P}">${esc(next)}</p>${button(url, included ? 'Open your dashboard' : 'See this enquiry')}`,
      `You receive this because you manage the ${esc(lead.franchiseName)} listing on FranchiseOntario.com.`),
    text: [intro, ...summary.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), next, url].map(plain).join('\n'),
  }
}

/**
 * A brand that has not joined: an enquiry is waiting, sign up to receive it.
 * Carries nothing that identifies the buyer.
 */
export function inviteEmail(o: { franchiseId: string; franchiseName: string; waiting: number; unsubscribeUrl: string; mailingAddress: string }) {
  const url = `${siteUrl()}/claim/${encodeURIComponent(o.franchiseId)}`
  const listing = `${siteUrl()}/directory/${encodeURIComponent(o.franchiseId)}`
  const many = o.waiting > 1
  const intro = many
    ? `${o.waiting} people have asked about opening a ${o.franchiseName} franchise through your page on FranchiseOntario.com.`
    : `Someone has asked about opening a ${o.franchiseName} franchise through your page on FranchiseOntario.com.`
  const why = `${o.franchiseName} hasn't joined FranchiseOntario yet, so we haven't passed ${many ? 'these enquiries' : 'the enquiry'} on. To receive ${many ? 'them' : 'it'}, claim your page and confirm that you work for the brand.`
  const cost = `Joining is free. ${priceLine()}`
  const footer = `Sent by FranchiseOntario.com, ${o.mailingAddress}. Questions: ${siteUrl()}/support`
  return {
    subject: many ? `${o.waiting} franchise enquiries are waiting for ${line(o.franchiseName, 70)}` : `A franchise enquiry is waiting for ${line(o.franchiseName, 80)}`,
    html: shell(many ? 'Enquiries are waiting for you' : 'An enquiry is waiting for you',
      `<p style="${P}">Hello,</p><p style="${P}">${esc(intro)}</p><p style="${P}">${esc(why)}</p>${button(url, 'Claim your page')}<p style="${P}">${esc(cost)}</p><p style="margin:0;font-size:14px"><a href="${esc(listing)}" style="color:#00228e">See your page</a></p>`,
      `${esc(footer)}<br />Not interested? <a href="${esc(o.unsubscribeUrl)}" style="color:#00228e">Stop these emails</a>. We won't write to this address about enquiries again.`),
    text: ['Hello,', intro, why, `Claim your page: ${url}`, cost, `Your page: ${listing}`, footer, `Stop these emails: ${o.unsubscribeUrl}`].map(plain).join('\n'),
  }
}

/** Tells the buyer honestly what happens next. */
export function buyerReceiptEmail(lead: LeadDetails, isMember: boolean) {
  const next = isMember
    ? `${lead.franchiseName} has an account with us and has been told about your enquiry. They'll contact you directly.`
    : `${lead.franchiseName} hasn't joined FranchiseOntario yet, so your details have not been passed on. We're keeping your enquiry, and the brand will be able to see it if it joins. If you're in a hurry, contact the brand through its own website as well.`
  const url = `${siteUrl()}/account`
  return {
    subject: `Your enquiry about ${line(lead.franchiseName, 80)}`,
    html: shell('We have your enquiry',
      `<p style="${P}">Hi ${esc(lead.name)},</p><p style="${P}">${esc(next)}</p>${rows([['Budget', lead.investmentBudget], ['City', lead.city], ['Timeline', lead.timeline]])}${button(url, 'See your enquiries')}`,
      `You receive this because this address was used to ask about ${esc(lead.franchiseName)}. If that wasn't you, contact us at ${esc(siteUrl())}/support and we'll delete it.`),
    text: [`Hi ${lead.name},`, next, `See your enquiries: ${url}`].map(plain).join('\n'),
  }
}

export function adminLeadEmail(lead: LeadDetails, outcome: string) {
  return {
    subject: `Enquiry about ${line(lead.franchiseName, 80)}`,
    html: shell('New enquiry on the site',
      `${rows([['Brand', lead.franchiseName], ['Name', lead.name], ['Email', lead.email], ['Phone', lead.phone], ['City', lead.city], ['Budget', lead.investmentBudget], ['Timeline', lead.timeline], ['Message', lead.message]])}<p style="${P}">${esc(outcome)}</p>${button(`${siteUrl()}/admin/brands`, 'Open brand contacts')}`,
      'Sent to the site owner.'),
  }
}
