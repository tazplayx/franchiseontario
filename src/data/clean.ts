/**
 * Tidies listings imported from the CFA directory before anyone sees them.
 *
 * The importer copies form text off the source page and fills gaps with guesses
 * (a year of 2000, 1 location, 4 weeks of training, an investment of five times
 * the fee). None of that came from the brand, so it is removed here and the page
 * says "Ask the brand" instead.
 */
import type { Franchise } from './franchises'

export const ASK = 'Ask the brand'

/** Everything from the source page's enquiry form onwards is boilerplate. */
const FORM_TEXT = /(please complete the fields below|\* indicates a required field|i wish to receive emails and newsletters|send me information on franchises|by submitting this form|note: information requests are a resource|solicitation for business or misuse)/i
const CODE_TEXT = /(display:|<\/?[a-z]|\{|\}|function\()/i

function cutForm(text: string): string {
  const at = text.search(FORM_TEXT)
  const kept = (at >= 0 ? text.slice(0, at) : text).replace(/\s+/g, ' ').trim()
  return kept.length >= 25 && kept.split(' ').length > 4 && !CODE_TEXT.test(kept) ? kept : ''
}

function shorten(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max).replace(/\s+\S*$/, '') + '…'
}

/** First full sentence of at least 25 characters, so "Mr." or "www." never ends it. */
function firstSentence(text: string): string {
  const m = text.match(/^.{25,}?[.!?](?=\s|$)/)
  return shorten((m ? m[0] : text).trim(), 150)
}

export function parseAmount(text: string): number {
  const m = text.replace(/\s/g, '').match(/(\d[\d,]*(?:\.\d+)?)(K|M)?/i)
  if (!m) return 0
  const n = parseFloat(m[1].replace(/,/g, ''))
  const unit = (m[2] ?? '').toUpperCase()
  return unit === 'M' ? n * 1e6 : unit === 'K' ? n * 1e3 : n
}

function cleanMoney(raw: string): string {
  const v = raw.replace(/\s+/g, ' ').replace(/\${2,}/g, () => '$').trim()
  if (v.length > 60 || !/\d/.test(v)) return ASK
  // Bare figures such as "50000" or "40,000"
  if (/^\d[\d,]*$/.test(v)) {
    const n = Number(v.replace(/,/g, ''))
    return n >= 1000 ? `$${n.toLocaleString('en-CA')}` : ASK
  }
  return v.includes('$') ? v : ASK
}

function cleanRate(raw: string): string {
  const v = raw.trim()
  return v.length <= 40 && /\d\s*%/.test(v) && !CODE_TEXT.test(v) ? v : ASK
}

export function cleanSourced(f: Franchise): Franchise {
  const long = cutForm(f.longDescription) || cutForm(f.description)
  const fallback = `${f.name} is listed in the Canadian Franchise Association directory. The brand has not added its own description yet.`

  // The importer invents a top of 2.5 times the bottom, and a bottom of 5 times the fee (or $50K)
  const { investmentMin: min, investmentMax: max } = f.financials
  const madeUpMax = max === Math.round(min * 2.5)
  const madeUpMin = madeUpMax && (min === 50000 || min === parseAmount(f.financials.franchiseFee) * 5)

  return {
    ...f,
    tagline: long ? firstSentence(long) : '',
    description: long ? shorten(long, 220) : fallback,
    longDescription: long || fallback,
    highlights: f.highlights.filter((h) =>
      h.length >= 20 && h.includes(' ') && !FORM_TEXT.test(h) && !CODE_TEXT.test(h) && !/an established franchise opportunity in Canada$/.test(h)),
    // "Canadian Brand" and "National Brand" were guessed from the location count
    badges: f.badges.filter((b) => b === 'CFA Member'),
    locations: f.locations > 1 ? f.locations : 0,
    franchiseeCount: 0,
    established: f.established === 2000 ? 0 : f.established,
    rating: 0,
    reviews: 0,
    trainingWeeks: 0,
    territory: ASK,
    idealCandidate: [],
    supportOffered: [],
    email: '',
    phone: '',
    financials: {
      ...f.financials,
      franchiseFee: cleanMoney(f.financials.franchiseFee),
      royaltyRate: cleanRate(f.financials.royaltyRate),
      marketingFee: cleanRate(f.financials.marketingFee),
      averageUnitVolume: ASK,
      netWorthRequired: cleanMoney(f.financials.netWorthRequired),
      liquidCapitalRequired: cleanMoney(f.financials.liquidCapitalRequired),
      // A few came through as "$440", which cannot be the cost of a franchise
      investmentMin: madeUpMin || min < 5000 ? 0 : min,
      investmentMax: madeUpMax || max < 5000 ? 0 : max,
    },
  }
}

// ── Display helpers: one wording everywhere for figures a brand has not given ──

export function money(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`
  return `$${n.toLocaleString('en-CA')}`
}

type Fin = Pick<Franchise, 'financials'>

export function investmentLabel(f: Fin): string {
  const { investmentMin: min, investmentMax: max } = f.financials
  if (!min && !max) return ASK
  if (!min) return `Up to ${money(max)}`
  if (!max || max <= min) return `From ${money(min)}`
  return `${money(min)} – ${money(max)}`
}

export function investmentShort(f: Fin): string {
  const min = f.financials.investmentMin
  return min ? `${money(min)}+` : ASK
}

export function locationsLabel(n: number): string {
  return n > 0 ? n.toLocaleString('en-CA') : ASK
}

export function known(v: string | undefined): v is string {
  return !!v && v !== ASK && v !== 'N/A' && !/^see website$/i.test(v)
}
