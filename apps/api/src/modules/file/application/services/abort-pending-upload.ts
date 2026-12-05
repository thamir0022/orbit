import {
  FileStatus,
  UploadSessionStatus,
  type UploadSessionId,
} from '@/modules/file/domain'
import {
  FileApplicationError,
  FileApplicationErrorCode,
} from '../errors/file-application.error'
import type { FileUnitOfWork } from '../ports/repositories/file-unit-of-work.port'
import { releaseFileReservation } from './release-file-reservation'
import { retryRepositoryConflict } from './repository-conflict-retry'

/** An initiated session can be aborted only once, before completion or expiry wins. */
export function abortPendingUpload(
  work: FileUnitOfWork,
  sessionId: UploadSessionId,
  reason: string
): Promise<void> {
  return retryRepositoryConflict(() =>
    work.execute(async (repos) => {
      const current = await repos.uploads.findById(sessionId)
      if (!current || current.entity.status !== UploadSessionStatus.INITIATED)
        return
      const pending = await repos.files.findById(current.entity.fileId)
      if (!pending || pending.entity.status !== FileStatus.PENDING_UPLOAD) {
        throw new FileApplicationError(
          FileApplicationErrorCode.CONFLICT,
          'Pending upload file not found'
        )
      }
      await releaseFileReservation(repos, pending.entity)
      pending.entity.reject(reason)
      current.entity.abort()
      await repos.files.update(pending.entity, pending.revision)
      await repos.uploads.update(current.entity, current.revision)
    })
  )
}
