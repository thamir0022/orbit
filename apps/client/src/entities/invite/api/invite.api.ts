import { httpClient } from '@/shared/api/config/http-client'
import {
  CreateWorkspaceInvitationInput,
  CreateWorkspaceInvitationResponse,
} from '../model/types'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

export async function createWorkspaceInvitation(
  payload: CreateWorkspaceInvitationInput
) {
  return await httpClient.post<CreateWorkspaceInvitationResponse>(
    API_ROUTES.WORKSPACES.CREATE_INVITATION,
    payload
  )
}

export function acceptInvitation(token: string) {
  return httpClient.post<{ workspaceSlug: string }>(
    API_ROUTES.WORKSPACES.ACCEPT_INVITATION(token),
    undefined,
    { skipAuthHandling: true }
  )
}

export function declineInvitation(token: string) {
  return httpClient.post<void>(
    API_ROUTES.WORKSPACES.DECLINE_INVITATION(token),
    undefined,
    { skipAuthHandling: true }
  )
}
