import { TeamId } from '@/modules/team/domain'
import { UserId } from '@/modules/user/domain'
import {
  WorkspaceId,
  WorkspaceMemberStatus,
  WorkspaceStatus,
} from '@/modules/workspace/domain'
import { CommentAccessService } from '@/modules/comment/application/services/comment-access.service'
import { GetCommentsUseCase } from '@/modules/comment/application/usecases/get-comments'
import { CommentTargetType } from '@/modules/comment/domain/enums/comment-target-type.enum'
import { MongoCommentTargetReader } from '@/modules/comment/infrastructure/persistance/mongoose/repositories/mongo-comment-target-reader.repository'
import { GetAuthorizedAccess } from '@/modules/file/application/use-cases/get-authorized-access/get-authorized-access.use-case'
import {
  Attachment,
  AttachmentTarget,
  AttachmentTargetType,
  FileId,
  FileScope,
  FileStatus,
} from '@/modules/file/domain'
import { OrbitFileAuthorizationAdapter } from '@/modules/file/infrastructure/authorization/orbit-file-authorization.adapter'
import { WorkItemId } from '../../domain/value-objects/work-item-id.vo'
import type { FindWorkItemByWorkspaceIdAndIdProps } from '../ports/work-item-repository.port'
import { WorkItemTargetReader } from './work-item-target-reader'

/** Supplies the port methods used by each read path. */
function stub<T>(methods: object): T {
  return methods as T
}

/** Exercises discussion reads and file grants with the same story and membership. */
function setup(
  options: {
    member?: WorkspaceMemberStatus | null
    workspace?: WorkspaceStatus
    missingItem?: boolean
    missingTeam?: boolean
  } = {}
) {
  const workspaceId = WorkspaceId.create()
  const teamId = TeamId.create()
  const storyId = WorkItemId.create()
  const actor = {
    workspaceId: workspaceId.value,
    userId: UserId.create().value,
  }
  const findWorkspace = jest
    .fn()
    .mockResolvedValue({ status: options.workspace ?? WorkspaceStatus.ACTIVE })
  const findMember = jest
    .fn()
    .mockResolvedValue(
      options.member === null
        ? null
        : { status: options.member ?? WorkspaceMemberStatus.ACTIVE }
    )
  const findItem = jest.fn(
    ({
      workspaceId: tenant,
      workItemId,
    }: FindWorkItemByWorkspaceIdAndIdProps) =>
      !options.missingItem &&
      workspaceId.equals(tenant) &&
      storyId.equals(workItemId)
        ? { teamId, isDeleted: false }
        : null
  )
  const findTeam = jest
    .fn()
    .mockResolvedValue(options.missingTeam ? null : { id: teamId })
  const targetReader = new WorkItemTargetReader(
    stub({ findByWorkspaceIdAndId: findItem }),
    stub({ findByWorkspaceIdAndId: findTeam })
  )
  const access = new CommentAccessService(
    stub({ findById: findWorkspace }),
    stub({ findMember }),
    new MongoCommentTargetReader(stub({}), targetReader)
  )
  const findRoots = jest.fn().mockResolvedValue([])
  const comments = new GetCommentsUseCase(
    stub({
      findRoots,
      countActive: jest.fn().mockResolvedValue(0),
      findReadModels: jest.fn().mockResolvedValue([]),
    }),
    access
  )
  const file = {
    id: FileId.create(),
    scope: FileScope.workspace(actor.workspaceId),
    status: FileStatus.READY,
    storageObject: { key: 'example' },
    mimeType: { value: 'text/plain' },
    originalName: 'note.txt',
  }
  const attachment = Attachment.create({
    workspaceId,
    fileId: file.id,
    target: AttachmentTarget.create(
      AttachmentTargetType.WORK_ITEM,
      storyId.value
    ),
    createdBy: UserId.create(actor.userId),
  })
  const signRead = jest
    .fn()
    .mockResolvedValue({ url: 'signed-file-url', expiresAt: new Date() })
  const download = new GetAuthorizedAccess(
    stub({ findById: jest.fn().mockResolvedValue({ entity: file }) }),
    stub({ findById: jest.fn().mockResolvedValue({ entity: attachment }) }),
    new OrbitFileAuthorizationAdapter(
      stub({ findMember }),
      stub({}),
      targetReader,
      stub({ findById: findWorkspace })
    ),
    stub({ signRead }),
    stub({ accessExpiresInSeconds: 60 })
  )
  return {
    workspaceId,
    teamId,
    storyId,
    findItem,
    findTeam,
    findRoots,
    signRead,
    readComments: (activeWorkspace = actor.workspaceId) =>
      comments.execute({
        workspaceId: activeWorkspace,
        actorId: actor.userId,
        targetType: CommentTargetType.WORK_ITEM,
        targetId: storyId.value,
      }),
    download: (activeWorkspace = actor.workspaceId) =>
      download.execute({
        actor: { ...actor, workspaceId: activeWorkspace },
        attachmentId: attachment.id.value,
        fileId: file.id.value,
      }),
  }
}

describe('Story collaboration access', () => {
  it('lets an active member read comments and download a file on a live story', async () => {
    const story = setup()
    await expect(story.readComments()).resolves.toMatchObject({ comments: [] })
    await expect(story.download()).resolves.toMatchObject({
      url: 'signed-file-url',
    })
    expect(story.findItem).toHaveBeenCalledWith({
      workspaceId: story.workspaceId,
      workItemId: story.storyId,
    })
    expect(story.findTeam).toHaveBeenCalledWith(story.workspaceId, story.teamId)
  })

  it('keeps the story discussion and file inside their owning workspace', async () => {
    const story = setup()
    const otherWorkspace = WorkspaceId.create().value
    await expect(story.readComments(otherWorkspace)).rejects.toHaveProperty(
      'code',
      'COMMENT_TARGET_NOT_FOUND'
    )
    await expect(story.download(otherWorkspace)).rejects.toHaveProperty(
      'code',
      'FILE_FORBIDDEN'
    )
    expect(story.findRoots).not.toHaveBeenCalled()
    expect(story.signRead).not.toHaveBeenCalled()
  })

  it.each([
    [
      'missing member',
      { member: null },
      'COMMENT_ACCESS_DENIED',
      'FILE_FORBIDDEN',
    ],
    [
      'suspended member',
      { member: WorkspaceMemberStatus.SUSPENDED },
      'COMMENT_ACCESS_DENIED',
      'FILE_FORBIDDEN',
    ],
    [
      'suspended workspace',
      { workspace: WorkspaceStatus.SUSPENDED },
      'COMMENT_WORKSPACE_UNAVAILABLE',
      'FILE_FORBIDDEN',
    ],
    [
      'missing story',
      { missingItem: true },
      'COMMENT_TARGET_NOT_FOUND',
      'FILE_NOT_FOUND',
    ],
    [
      'deleted team',
      { missingTeam: true },
      'COMMENT_TARGET_NOT_FOUND',
      'FILE_NOT_FOUND',
    ],
  ] as const)(
    'withholds comments and the storage grant for a %s',
    async (_scenario, options, commentError, fileError) => {
      const story = setup(options)
      await expect(story.readComments()).rejects.toHaveProperty(
        'code',
        commentError
      )
      await expect(story.download()).rejects.toHaveProperty('code', fileError)
      expect(story.findRoots).not.toHaveBeenCalled()
      expect(story.signRead).not.toHaveBeenCalled()
    }
  )
})
