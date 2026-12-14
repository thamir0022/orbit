import type { StoryListItemOutput } from '../../contracts/work-item-list-item.output'

/** A page of stories with canonical links to their owning teams. */
export interface GetTeamStoriesOutput {
  readonly items: readonly StoryListItemOutput[]
  readonly total: number
  readonly page: number
  readonly limit: number
  readonly hasNextPage: boolean
}
