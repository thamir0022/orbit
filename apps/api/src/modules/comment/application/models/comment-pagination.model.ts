import { HttpStatus } from '@nestjs/common'

import { CommentDomainException } from '../../domain/exceptions/comment-domain.exception'
import { CommentId } from '../../domain/value-objects/comment-id.vo'
import type { Comment } from '../../domain/entities/comment.entity'
import type { CommentPageCursor } from '../ports/comment-query-repository.port'

export const DEFAULT_COMMENT_PAGE_LIMIT = 20
export const MAX_COMMENT_PAGE_LIMIT = 50

/** Ensures all comment pagination requests remain bounded. */
export function resolveCommentPageLimit(limit?: number): number {
  const value = limit ?? DEFAULT_COMMENT_PAGE_LIMIT

  if (
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > MAX_COMMENT_PAGE_LIMIT
  ) {
    throw new CommentDomainException(
      'COMMENT_PAGE_LIMIT_INVALID',
      'Comment page limit must be between 1 and 50',
      HttpStatus.BAD_REQUEST
    )
  }

  return value
}

/**
 * Decodes an opaque cursor containing a creation timestamp and comment ID.
 * Invalid or malformed cursors are rejected before querying the database.
 */
export function decodeCommentCursor(
  cursor?: string
): CommentPageCursor | undefined {
  if (cursor === undefined) {
    return undefined
  }

  const invalid = (): never => {
    throw new CommentDomainException(
      'COMMENT_CURSOR_INVALID',
      'Invalid comment pagination cursor',
      HttpStatus.BAD_REQUEST
    )
  }

  if (
    cursor.length === 0 ||
    cursor.length > 256 ||
    !/^[A-Za-z0-9_-]+$/.test(cursor)
  ) {
    return invalid()
  }

  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8')
    )

    if (
      !Array.isArray(decoded) ||
      decoded.length !== 2 ||
      typeof decoded[0] !== 'string' ||
      typeof decoded[1] !== 'string'
    ) {
      return invalid()
    }

    const [timestamp, id] = decoded as [string, string]
    const createdAt = new Date(timestamp)

    if (
      !Number.isFinite(createdAt.getTime()) ||
      createdAt.toISOString() !== timestamp
    ) {
      return invalid()
    }

    return {
      createdAt,
      id: CommentId.create(id),
    }
  } catch {
    return invalid()
  }
}

/** Encodes the last returned comment as the next pagination position. */
export function encodeCommentCursor(comment: Comment): string {
  return Buffer.from(
    JSON.stringify([comment.createdAt.toISOString(), comment.id.value])
  ).toString('base64url')
}
