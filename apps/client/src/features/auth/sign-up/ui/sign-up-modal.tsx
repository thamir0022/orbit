'use client'

import { useRouter } from 'next/navigation'

import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog'
import { useSignUpStore } from '../model/sign-up.store'
import { SignUpStepper } from './SignUpStepper'
import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'

export function SignUpModal({
  invitationToken,
}: {
  invitationToken: string | null
}) {
  const [openAlert, setOpenAlert] = useState<boolean>(false)
  const router = useRouter()

  const currentStep = useSignUpStore((state) => state.currentStep)

  const handleDialogClose = () => {
    if (currentStep > 1) setOpenAlert(true)
    else router.back()
  }

  return (
    <Dialog open onOpenChange={handleDialogClose}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="sr-only">Create your Orbit account</DialogTitle>
        <SignUpStepper invitationToken={invitationToken} />
      </DialogContent>
      <AlertDialog open={openAlert} onOpenChange={setOpenAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave sign-up?</AlertDialogTitle>
            <AlertDialogDescription>
              Your sign-up progress will be cleared. You can start again from
              your invitation link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep signing up</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.back()}>
              Leave sign-up
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  )
}
