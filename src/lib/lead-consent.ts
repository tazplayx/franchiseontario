/** Shown on the form and stored with each enquiry, so both always say the same thing. */
export function consentText(franchiseName: string, isMember: boolean): string {
  return isMember
    ? `I agree that FranchiseOntario may give my details and message to ${franchiseName} so they can contact me.`
    : `I agree that FranchiseOntario may keep my enquiry, and give my details and message to ${franchiseName} if the brand joins FranchiseOntario.`
}

export const BUDGETS = ['Under $100K', '$100K – $250K', '$250K – $500K', '$500K – $1M', 'Over $1M', 'Not sure yet']
export const TIMELINES = ['As soon as possible', 'In 3 to 6 months', 'In 6 to 12 months', 'Just looking']
