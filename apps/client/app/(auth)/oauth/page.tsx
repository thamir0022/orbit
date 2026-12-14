import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/shared/ui/button'

export const metadata: Metadata = {
  title: 'OAuth | Orbit',
  description: 'OAuth authentication',
}

export default async function OAuth({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>
}) {
  const { error } = await searchParams
  return (
    <div className="w-full md:w-1/2 px-10 flex flex-col items-center justify-center gap-5">
      <p className="md:text-xl text-center">
        {error === 'access_denied'
          ? 'Google sign-in was cancelled.'
          : 'Orbit could not complete Google sign-in. Please try again.'}
      </p>
      <Button asChild>
        <Link href="/sign-in">Back to sign in</Link>
      </Button>
    </div>
  )
}
