'use client'

import { useRouter } from 'next/navigation'
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog'
import { SignInForm } from './sign-in-form'

/** Uses the same authentication and return flow as the full-page sign-in. */
export function SignInModal() {
  const router = useRouter()
  return (
    <Dialog open onOpenChange={() => router.back()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>Sign in to join your workspace</DialogTitle>
        <SignInForm />
      </DialogContent>
    </Dialog>
  )
}
