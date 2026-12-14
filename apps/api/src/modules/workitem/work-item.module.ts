import { SubscriptionCoreModule } from '@/modules/subscription/subscription-core.module'
import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import {
  WorkItemModel,
  WorkItemSchema,
} from './infrastructure/persistance/mongoose/schemas/work-item.schema'
import { WorkItemProviders } from './infrastructure/providers/work-item.provider'
import {
  WORK_ITEM_TARGET_READER,
  WorkItemTargetReader,
} from './application/services/work-item-target-reader'
import {
  TeamWorkItemCounterModel,
  TeamWorkItemCounterSchema,
} from './infrastructure/persistance/mongoose/schemas/work-item-counter.schema'
import { WorkItemController } from './presentation/http/controllers/work-item.controller'
import {
  CREATE_WORK_ITEM_USE_CASE,
  CreateWorkItemUseCase,
} from './application/usecases/create-work-item'
import {
  GET_WORK_ITEMS_USE_CASE,
  GetWorkItemsUseCase,
} from './application/usecases/get-workitems'
import {
  GET_WORK_ITEM_USE_CASE,
  GetWorkItemUseCase,
} from './application/usecases/get-workitem'
import {
  DELETE_WORK_ITEM_USE_CASE,
  DeleteWorkItemUseCase,
} from './application/usecases/delete-workitem'
import {
  UPDATE_WORK_ITEM_USE_CASE,
  UpdateWorkItemUseCase,
} from './application/usecases/update-workitem'
import {
  GET_TEAM_STORIES_USE_CASE,
  GetTeamStoriesUseCase,
} from './application/usecases/get-team-stories'
import { TeamModule } from '../team/team.module'
import { TeamStoriesController } from './presentation/http/controllers/team-stories.controller'
import { ProjectStoriesController } from './presentation/http/controllers/project-stories.controller'
import {
  GET_PROJECT_STORIES_USE_CASE,
  GetProjectStoriesUseCase,
} from './application/usecases/get-project-stories/get-project-stories.usecase'
import { WorkspaceModule } from '../workspace/workspace.module'
import { ProjectModule } from '../project/project.module'
import {
  TEAM_STORY_CONTEXT_SERVICE,
  TeamStoryContextService,
} from './application/services/team-story-context.service'
import {
  CREATE_TEAM_STORY_USE_CASE,
  CreateTeamStoryUseCase,
} from './application/usecases/create-team-story'
import {
  UPDATE_TEAM_STORY_USE_CASE,
  UpdateTeamStoryUseCase,
} from './application/usecases/update-team-story'
import {
  DELETE_TEAM_STORY_USE_CASE,
  DeleteTeamStoryUseCase,
} from './application/usecases/delete-team-story'
import { WORK_ITEM_REPOSITORY } from './application/ports/work-item-repository.port'
import {
  TEAM_STORY_SUBTASKS_SERVICE,
  TeamStorySubtasksService,
} from './application/services/team-story-subtasks.service'

/** Wires work-item persistence and the workspace, project and team endpoints. */
/** Wires work-item operations and the shared collaboration target lookup. */
@Module({
  imports: [
    SubscriptionCoreModule,
    MongooseModule.forFeature([
      {
        name: WorkItemModel.name,
        schema: WorkItemSchema,
      },
      {
        name: TeamWorkItemCounterModel.name,
        schema: TeamWorkItemCounterSchema,
      },
    ]),
    TeamModule,
    WorkspaceModule,
    ProjectModule,
  ],
  providers: [
    ...WorkItemProviders,
    { provide: WORK_ITEM_TARGET_READER, useClass: WorkItemTargetReader },
    {
      provide: GET_PROJECT_STORIES_USE_CASE,
      useClass: GetProjectStoriesUseCase,
    },
    {
      provide: TEAM_STORY_SUBTASKS_SERVICE,
      useClass: TeamStorySubtasksService,
    },
    {
      provide: TEAM_STORY_CONTEXT_SERVICE,
      useClass: TeamStoryContextService,
    },
    {
      provide: CREATE_TEAM_STORY_USE_CASE,
      useClass: CreateTeamStoryUseCase,
    },
    {
      provide: UPDATE_TEAM_STORY_USE_CASE,
      useClass: UpdateTeamStoryUseCase,
    },
    {
      provide: DELETE_TEAM_STORY_USE_CASE,
      useClass: DeleteTeamStoryUseCase,
    },
    {
      provide: CREATE_WORK_ITEM_USE_CASE,
      useClass: CreateWorkItemUseCase,
    },
    {
      provide: GET_WORK_ITEMS_USE_CASE,
      useClass: GetWorkItemsUseCase,
    },
    {
      provide: GET_WORK_ITEM_USE_CASE,
      useClass: GetWorkItemUseCase,
    },
    {
      provide: DELETE_WORK_ITEM_USE_CASE,
      useClass: DeleteWorkItemUseCase,
    },
    {
      provide: UPDATE_WORK_ITEM_USE_CASE,
      useClass: UpdateWorkItemUseCase,
    },
    {
      provide: GET_TEAM_STORIES_USE_CASE,
      useClass: GetTeamStoriesUseCase,
    },
  ],
  controllers: [
    WorkItemController,
    TeamStoriesController,
    ProjectStoriesController,
  ],
  exports: [WORK_ITEM_REPOSITORY, WORK_ITEM_TARGET_READER],
})
export class WorkItemModule {}
