import type { WorkItemStatus } from '@/entities/work-item'
import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'
import { storyPath } from './story-detail.api'

interface Subtask {
  id: string
  key: string
  title: string
  status: WorkItemStatus
  assignee: { displayName: string } | null
}

interface SubtaskPage {
  items: Subtask[]
  page: number
  hasNextPage: boolean
  total: number
}

/** Lists every status, including completed subtasks, under one team story. */
export async function getStorySubtasks(
  teamKey: string,
  storyKey: string,
  page: number,
  signal: AbortSignal
) {
  const { data } = await httpClient.get<SubtaskPage>(
    storyPath(teamKey, storyKey) + '/subtasks',
    {
      params: { page, limit: 20 },
      signal,
    }
  )
  return data
}

export function createSubtask(
  teamKey: string,
  storyKey: string,
  title: string
) {
  return httpClient.post(storyPath(teamKey, storyKey) + '/subtasks', { title })
}

export function setSubtaskStatus(
  teamKey: string,
  storyKey: string,
  taskKey: string,
  status: 'done' | 'todo'
) {
  return httpClient.patch(
    `${storyPath(teamKey, storyKey)}/subtasks/${encodeURIComponent(taskKey)}`,
    { status }
  )
}

export function deleteSubtask(key: string) {
  return httpClient.delete(API_ROUTES.WORK_ITEMS.BY_KEY(key))
}
