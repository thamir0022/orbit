import { httpClient } from '@/shared/api/config/http-client'
import type { JSONContent } from '@/shared/lib/tiptap'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

export interface CreateSprintInput {
  readonly teamKey: string
  readonly name?: string
  readonly goal?: JSONContent
  readonly description?: JSONContent
  readonly startDate: string
  readonly endDate: string
}

/** Creates a planned sprint using the API's team-key contract. */
export async function createSprint(input: CreateSprintInput): Promise<void> {
  await httpClient.post(API_ROUTES.SPRINTS.BASE, input)
}
