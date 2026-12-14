import { SignUpPage, type SignUpPageProps } from '@/_pages/auth/sign-up'

export default function SignUp({ searchParams }: SignUpPageProps) {
  return <SignUpPage searchParams={searchParams} modal />
}
