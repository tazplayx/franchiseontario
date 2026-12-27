import QuizClient from '@/components/QuizClient'
import { getListingCards } from '@/lib/server/listings'

export const revalidate = 300

export default async function QuizPage() {
  return <QuizClient listings={await getListingCards()} />
}
