import { useMutation } from '@tanstack/react-query'
import type { ProfileStepData } from '../model/sign-up-details.schema'
import { API_ROUTES } from '@/shared/api/routes/api.routes'
import { httpClient } from '@/shared/api/config/http-client'

// We omit confirmPassword before sending to the server
type SetupProfilePayload = Omit<ProfileStepData, 'confirmPassword'> & {
  registrationToken: string
  invitationToken: string
}

async function completeRegistration(data: SetupProfilePayload) {
  return httpClient.post<{ slug: string }>(
    API_ROUTES.AUTH.COMPLETE_REGISTRATION,
    data,
    { skipAuthHandling: true }
  )
}

export function useCompleteRegistrationMutation() {
  return useMutation({
    mutationFn: completeRegistration,
  })
}
