import RegisterForm from '@/components/RegisterForm'

export default function RegisterPage({ searchParams }: { searchParams: { plan?: string } }) {
  return <RegisterForm plan={typeof searchParams.plan === 'string' ? searchParams.plan : 'basic'} />
}
