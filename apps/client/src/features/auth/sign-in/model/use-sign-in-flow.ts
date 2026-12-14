'use client'

import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toApiError } from '@orbit/http-client'
import { useRouter, useSearchParams } from 'next/navigation'

import { SignInFormData, signInSchema } from '../model/sign-in.schema'
import { useSignInMutation } from './sign-in.mutation'
import type { WorkspaceListItem } from '@/entities/workspace'
import { getInvitationToken } from '@/entities/invite/model/invitation-token'
import { getReturnPath } from './return-path'

type Step = 'email' | 'password'

export function useSignInFlow() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [step, setStep] = React.useState<Step>('email')
  const [direction, setDirection] = React.useState(0)
  const [workspaces, setWorkspaces] = React.useState<WorkspaceListItem[]>([])

  const { mutate: signIn, isPending: isSigningIn } = useSignInMutation()

  const form = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: '',
      password: '',
    },
    mode: 'onTouched',
  })

  const invitationToken = getInvitationToken(searchParams.get('invite'))
  const redirectUrl = getReturnPath(searchParams.get('redirecturl'))

  const submitEmail = async () => {
    const isValid = await form.trigger('email')

    if (!isValid) {
      return
    }

    setDirection(1)
    setStep('password')
  }

  const submitPassword = async () => {
    const isValid = await form.trigger('password')

    if (!isValid) {
      return
    }

    const data = form.getValues()

    form.clearErrors('root')
    signIn(data, {
      onError: (cause) => {
        const error = toApiError(cause)
        if (error.type !== 'CANCELED')
          form.setError('root', { message: error.message })
      },
      onSuccess: (res) => {
        if (!res.success) {
          return
        }

        const workspaceList = res.data.workspaces ?? []

        // Reload the invitation with the new session and discard cached account data.
        if (invitationToken)
          return window.location.replace(`/invite/${invitationToken}`)
        if (redirectUrl) return router.replace(redirectUrl)

        if (workspaceList.length === 0) {
          router.replace('/workspaces/new')
          return
        }

        if (workspaceList.length === 1) {
          router.replace(`/${workspaceList[0].slug}/overview`)
          return
        }

        setWorkspaces(workspaceList)
      },
    })
  }

  const selectWorkspace = (workspace: WorkspaceListItem) => {
    router.replace(`/${workspace.slug}/overview`)
  }

  const closeWorkspaceSelection = () => {
    setWorkspaces([])
  }

  const goBack = () => {
    form.clearErrors('root')
    setDirection(-1)
    setStep('email')
  }

  return {
    state: {
      step,
      direction,
      invitationToken,
      isSigningIn,
      workspaces,
      isWorkspaceSelectionOpen: workspaces.length > 1,
    },

    form,

    actions: {
      submitEmail,
      submitPassword,
      goBack,
      selectWorkspace,
      closeWorkspaceSelection,
    },
  }
}
