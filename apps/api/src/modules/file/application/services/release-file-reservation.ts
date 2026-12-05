import { FileScopeType, type File } from '@/modules/file/domain'
import {
  FileApplicationError,
  FileApplicationErrorCode,
} from '../errors/file-application.error'
import type { FileRepositorySet } from '../ports/repositories/file-unit-of-work.port'

/** The caller also persists the terminal file transition in this transaction. */
export async function releaseFileReservation(
  repos: FileRepositorySet,
  file: File
): Promise<void> {
  const usage = await repos.usage.findByScope(file.scope)
  if (!usage)
    throw new FileApplicationError(
      FileApplicationErrorCode.CONFLICT,
      'Storage reservation not found'
    )
  if (file.scope.type === FileScopeType.WORKSPACE) {
    await repos.entitlements.release(
      file.scope.id,
      'reservedStorageBytes',
      file.expectedSize.bytes,
      repos.transaction
    )
  }
  usage.entity.releaseReservation(file.expectedSize)
  await repos.usage.update(usage.entity, usage.revision)
}
