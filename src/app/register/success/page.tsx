import { redirect } from 'next/navigation'

/** Old address. Payments now start and end in the dashboard. */
export default function OldPage() {
  redirect('/dashboard?tab=billing')
}
