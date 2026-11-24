import { HttpStatus } from '@nestjs/common'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { AggregateRoot } from '@/shared/domain'
import { CommentDomainException } from '../exceptions/comment-domain.exception'
import type {
  CommentProps,
  CreateCommentProps,
  CreateReplyProps,
} from '../interfaces/comment.interface'
import { CommentContent } from '../value-objects/comment-content.vo'
import { CommentId } from '../value-objects/comment-id.vo'
import { CommentTarget } from '../value-objects/comment-target.vo'

/**
 * Models a comment as an independent aggregate within a workspace.
 * Replies share the root comment's target and reference its ID through parentId.
 */
export class Comment extends AggregateRoot<CommentId> {
  private readonly _workspaceId: WorkspaceId
  private readonly _target: CommentTarget
  private readonly _authorId: UserId
  private readonly _parentId: CommentId | null
  private _content: CommentContent | null
  private _revision: number
  private _editedAt: Date | null
  private _resolvedAt: Date | null
  private _resolvedBy: UserId | null
  private _resolutionCommentId: CommentId | null
  private _deletedAt: Date | null
  private _deletedBy: UserId | null
  private readonly _createdAt: Date
  private _updatedAt: Date

  private constructor(props: CommentProps) {
    super(props.id)
    this._workspaceId = props.workspaceId
    this._target = props.target
    this._authorId = props.authorId
    this._parentId = props.parentId
    this._content = props.content
    this._revision = props.revision
    this._editedAt = this.cloneDate(props.editedAt)
    this._resolvedAt = this.cloneDate(props.resolvedAt)
    this._resolvedBy = props.resolvedBy
    this._resolutionCommentId = props.resolutionCommentId
    this._deletedAt = this.cloneDate(props.deletedAt)
    this._deletedBy = props.deletedBy
    this._createdAt = new Date(props.createdAt)
    this._updatedAt = new Date(props.updatedAt)
    this.assertInvariants()
  }

  /** Creates a new root comment for a workspace resource. */
  static create(props: CreateCommentProps): Comment {
    const now = new Date()
    return new Comment({
      id: CommentId.create(),
      workspaceId: WorkspaceId.create(props.workspaceId),
      target: props.target,
      authorId: UserId.create(props.authorId),
      parentId: null,
      content: CommentContent.create(props.content),
      revision: 1,
      editedAt: null,
      resolvedAt: null,
      resolvedBy: null,
      resolutionCommentId: null,
      deletedAt: null,
      deletedBy: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  // The application layer is responsible for loading and authorizing the root.
  /** Creates a flat reply that inherits the root comment's target and workspace. */
  static createReply(root: Comment, props: CreateReplyProps): Comment {
    if (!root.isRoot || root.isDeleted) {
      throw new CommentDomainException(
        'COMMENT_THREAD_INVALID',
        'Replies require an existing, active root comment'
      )
    }

    const now = new Date()
    return new Comment({
      id: CommentId.create(),
      workspaceId: root.workspaceId,
      target: root.target,
      authorId: UserId.create(props.authorId),
      parentId: root.id,
      content: CommentContent.create(props.content),
      revision: 1,
      editedAt: null,
      resolvedAt: null,
      resolvedBy: null,
      resolutionCommentId: null,
      deletedAt: null,
      deletedBy: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  /** Restores stored comment state while enforcing aggregate invariants. */
  static reconstitute(props: CommentProps): Comment {
    return new Comment(props)
  }

  /** Replaces content and advances the revision for optimistic concurrency. */
  edit(content: CommentContent): void {
    this.assertNotDeleted()
    this._content = content
    this._editedAt = this.touch()
  }

  /** Soft-deletes the comment while preserving its ID and reply relationships. */
  delete(actorId: UserId): void {
    this.assertNotDeleted()
    this._deletedAt = this.touch()
    this._deletedBy = actorId
    // Removing content also clears its derived mention references.
    this._content = null

    this._resolvedAt = null
    this._resolvedBy = null
    this._resolutionCommentId = null
  }

  /** Marks a root discussion as resolved, optionally identifying a reply. */
  resolve(actorId: UserId, resolutionCommentId: CommentId | null = null): void {
    this.assertNotDeleted()
    this.assertRoot()
    if (this.isResolved) return

    this._resolvedAt = this.touch()
    this._resolvedBy = actorId
    this._resolutionCommentId = resolutionCommentId
  }

  /** Restores a resolved root discussion to its open state. */
  reopen(): void {
    this.assertNotDeleted()
    this.assertRoot()
    if (!this.isResolved) return

    this._resolvedAt = null
    this._resolvedBy = null
    this._resolutionCommentId = null
    this.touch()
  }

  get id(): CommentId {
    return this._id
  }
  get workspaceId(): WorkspaceId {
    return this._workspaceId
  }
  get target(): CommentTarget {
    return this._target
  }
  get authorId(): UserId {
    return this._authorId
  }
  get parentId(): CommentId | null {
    return this._parentId
  }
  get content(): CommentContent | null {
    return this._content
  }
  get mentionedUserIds(): readonly string[] {
    return this._content?.mentionedUserIds ?? []
  }
  get revision(): number {
    return this._revision
  }
  get editedAt(): Date | null {
    return this.cloneDate(this._editedAt)
  }
  get resolvedAt(): Date | null {
    return this.cloneDate(this._resolvedAt)
  }
  get resolvedBy(): UserId | null {
    return this._resolvedBy
  }
  get resolutionCommentId(): CommentId | null {
    return this._resolutionCommentId
  }
  get deletedAt(): Date | null {
    return this.cloneDate(this._deletedAt)
  }
  get deletedBy(): UserId | null {
    return this._deletedBy
  }
  get createdAt(): Date {
    return new Date(this._createdAt)
  }
  get updatedAt(): Date {
    return new Date(this._updatedAt)
  }
  get isRoot(): boolean {
    return this._parentId === null
  }
  get isDeleted(): boolean {
    return this._deletedAt !== null
  }
  get isResolved(): boolean {
    return this._resolvedAt !== null
  }

  private touch(): Date {
    const next = new Date(Math.max(Date.now(), this._updatedAt.getTime() + 1))
    this._updatedAt = next
    this._revision += 1
    return new Date(next)
  }

  private assertNotDeleted(): void {
    if (this.isDeleted) {
      throw new CommentDomainException(
        'COMMENT_DELETED',
        'Deleted comments cannot be modified',
        HttpStatus.CONFLICT
      )
    }
  }

  private assertRoot(): void {
    if (!this.isRoot) {
      throw new CommentDomainException(
        'COMMENT_THREAD_INVALID',
        'Only root comments can be resolved'
      )
    }
  }

  private assertInvariants(): void {
    if (
      !Number.isSafeInteger(this._revision) ||
      this._revision < 1 ||
      Number.isNaN(this._createdAt.getTime()) ||
      Number.isNaN(this._updatedAt.getTime()) ||
      this._updatedAt < this._createdAt
    ) {
      throw new CommentDomainException(
        'COMMENT_STATE_INVALID',
        'Invalid comment state'
      )
    }

    const deleted = this._deletedAt !== null
    if (
      deleted !== (this._deletedBy !== null) ||
      deleted !== (this._content === null)
    ) {
      throw new CommentDomainException(
        'COMMENT_STATE_INVALID',
        'Invalid deletion state'
      )
    }

    if (
      this._resolvedAt === null &&
      (this._resolvedBy !== null || this._resolutionCommentId !== null)
    ) {
      throw new CommentDomainException(
        'COMMENT_STATE_INVALID',
        'Invalid resolution state'
      )
    }

    if (
      this._resolvedAt !== null &&
      (this._resolvedBy === null || !this.isRoot || deleted)
    ) {
      throw new CommentDomainException(
        'COMMENT_STATE_INVALID',
        'Invalid resolved thread'
      )
    }

    for (const date of [this._editedAt, this._resolvedAt, this._deletedAt]) {
      if (date !== null && Number.isNaN(date.getTime())) {
        throw new CommentDomainException(
          'COMMENT_STATE_INVALID',
          'Invalid audit date'
        )
      }
    }
  }

  private cloneDate(date: Date | null): Date | null {
    return date === null ? null : new Date(date)
  }
}
