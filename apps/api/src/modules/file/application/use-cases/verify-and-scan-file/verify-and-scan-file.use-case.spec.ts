import { UserId } from '@/modules/user/domain'
import {
  File,
  FileMimeType,
  FileScope,
  FileSize,
  FileStatus,
  FileMediaType,
  StorageObjectRef,
  StorageUsage,
  UploadSession,
} from '@/modules/file/domain'
import type { FileRepository } from '../../ports/repositories/file-repository.port'
import type { UploadSessionRepository } from '../../ports/repositories/upload-session-repository.port'
import type {
  FileRepositorySet,
  FileUnitOfWork,
} from '../../ports/repositories/file-unit-of-work.port'
import type { ObjectStoragePort } from '../../ports/object-storage.port'
import type { StorageObjectKeyFactoryPort } from '../../ports/storage-object-key-factory.port'
import { PromoteFile } from '../promote-file/promote-file.use-case'
import { VerifyAndScanFile } from './verify-and-scan-file.use-case'

describe('File verification', () => {
  function setup() {
    const file = File.create({
      scope: FileScope.workspace('01a135b2-ae9f-7302-a34f-a24f9d900871'),
      createdBy: UserId.create('01a135b2-ae9e-7671-a9a1-78f4deab4ee8'),
      originalName: 'example.txt',
      declaredMimeType: FileMimeType.create('text/plain'),
      expectedSize: FileSize.create(5),
    })
    const staging = StorageObjectRef.create({
      locationId: 'primary',
      key: 'staging/test',
    })
    const session = UploadSession.create({
      fileId: file.id,
      initiatedBy: file.createdBy,
      stagingObject: staging,
      expectedSize: file.expectedSize,
      expiresAt: new Date(Date.now() + 60_000),
    })
    session.complete()
    const files = {
      findById: jest.fn().mockResolvedValue({ entity: file, revision: 0 }),
      update: jest.fn(),
    }
    const uploads = {
      findByFileId: jest
        .fn()
        .mockResolvedValue({ entity: session, revision: 0 }),
    }
    const usage = StorageUsage.create(file.scope)
    usage.reserve(file.expectedSize, FileSize.create(100))
    const repos = {
      files,
      entitlements: { release: jest.fn(), commitStorage: jest.fn() },
      transaction: { session: {} },
      usage: {
        findByScope: jest
          .fn()
          .mockResolvedValue({ entity: usage, revision: 0 }),
        update: jest.fn(),
      },
    }
    const unitOfWork: FileUnitOfWork = {
      execute: (work) => work(repos as unknown as FileRepositorySet),
    }
    const storage = {
      inspect: jest
        .fn()
        .mockResolvedValue({ sizeBytes: 5, etag: 'etag', versionId: 'v1' }),
    }
    const inspector = {
      inspect: jest.fn().mockResolvedValue({
        sizeBytes: 5,
        mimeType: 'text/plain',
        mediaType: FileMediaType.DOCUMENT,
        sha256: 'a'.repeat(64),
      }),
    }
    const scanner = {
      scan: jest.fn().mockResolvedValue({ clean: true, reason: null }),
    }
    const promote = { execute: jest.fn() }
    const verify = new VerifyAndScanFile(
      files as unknown as FileRepository,
      uploads as unknown as UploadSessionRepository,
      unitOfWork,
      storage as unknown as ObjectStoragePort,
      inspector,
      scanner,
      promote as unknown as PromoteFile
    )
    return {
      verify,
      file,
      scanner,
      promote,
      inspector,
      repos,
      usage,
      files,
      unitOfWork,
      staging,
      uploads,
    }
  }

  it('never promotes or marks a file clean during a scanner outage', async () => {
    const { verify, file, scanner, promote } = setup()
    scanner.scan.mockRejectedValue(new Error('Scanner unavailable'))
    await expect(verify.execute(file.id.value)).rejects.toThrow(
      'Scanner unavailable'
    )
    expect(promote.execute).not.toHaveBeenCalled()
    expect(file.status).toBe(FileStatus.PENDING_UPLOAD)
  })

  it('promotes the exact object version that passed inspection and scanning', async () => {
    const { verify, file, scanner, promote, inspector } = setup()
    await verify.execute(file.id.value)
    const pinned = StorageObjectRef.create({
      locationId: 'primary',
      key: 'staging/test',
      versionId: 'v1',
    })
    expect(inspector.inspect).toHaveBeenCalledWith(
      expect.objectContaining({ object: pinned })
    )
    expect(scanner.scan).toHaveBeenCalledWith(pinned, 'etag')
    expect(promote.execute).toHaveBeenCalledWith(
      expect.objectContaining({ stagingObject: pinned })
    )
  })

  it('releases a rejected workspace file reservation once across worker retries', async () => {
    const { verify, file, scanner, promote, repos, usage } = setup()
    scanner.scan.mockResolvedValue({ clean: false, reason: 'infected' })
    await verify.execute(file.id.value)
    await verify.execute(file.id.value)
    expect(promote.execute).not.toHaveBeenCalled()
    expect(file.status).toBe(FileStatus.REJECTED)
    expect(usage.reservedBytes).toBe(0)
    expect(repos.entitlements.release).toHaveBeenCalledTimes(1)
    expect(repos.entitlements.release).toHaveBeenCalledWith(
      file.scope.id,
      'reservedStorageBytes',
      5,
      repos.transaction
    )
  })

  it('commits verified permanent bytes once across promotion retries', async () => {
    const { verify, file, files, unitOfWork, staging, usage, repos } = setup()
    await verify.execute(file.id.value)
    const destination = StorageObjectRef.create({
      locationId: 'primary',
      key: 'permanent/test',
    })
    const sha256 = file.checksum!.sha256
    const storage = {
      inspect: jest
        .fn()
        .mockResolvedValue({ sizeBytes: 5, etag: 'etag', sha256 }),
      promote: jest.fn().mockResolvedValue(destination),
    }
    const promote = new PromoteFile(
      files as unknown as FileRepository,
      unitOfWork,
      storage as unknown as ObjectStoragePort,
      { permanent: () => destination } as unknown as StorageObjectKeyFactoryPort
    )
    const input = {
      fileId: file.id.value,
      stagingObject: staging,
      sourceEtag: 'etag',
      sha256,
    }
    await promote.execute(input)
    await promote.execute(input)
    expect(file.status).toBe(FileStatus.READY)
    expect(usage.reservedBytes).toBe(0)
    expect(usage.usedBytes).toBe(5)
    expect(repos.entitlements.commitStorage).toHaveBeenCalledTimes(1)
    expect(repos.entitlements.commitStorage).toHaveBeenCalledWith(
      file.scope.id,
      file.expectedSize.bytes,
      5,
      repos.transaction
    )
  })

  it('recovers a verified permanent copy after an interrupted commit and staging expiry', async () => {
    const {
      verify,
      file,
      files,
      uploads,
      unitOfWork,
      inspector,
      scanner,
      usage,
      repos,
    } = setup()
    await verify.execute(file.id.value)
    const destination = StorageObjectRef.create({
      locationId: 'primary',
      key: 'objects/test',
    })
    const storage = {
      inspect: jest.fn((object: StorageObjectRef) =>
        Promise.resolve(
          object.key === destination.key
            ? {
                sizeBytes: 5,
                sha256: file.checksum!.sha256,
                versionId: 'copy-v1',
              }
            : null
        )
      ),
      promote: jest.fn(),
    }
    const storagePort = storage as unknown as ObjectStoragePort
    const fileRepo = files as unknown as FileRepository
    const retry = new VerifyAndScanFile(
      fileRepo,
      uploads as unknown as UploadSessionRepository,
      unitOfWork,
      storagePort,
      inspector,
      scanner,
      new PromoteFile(fileRepo, unitOfWork, storagePort, {
        permanent: () => destination,
      } as unknown as StorageObjectKeyFactoryPort)
    )
    storage.inspect.mockResolvedValueOnce({
      sizeBytes: 5,
      sha256: 'b'.repeat(64),
      versionId: 'unexpected-version',
    })
    await expect(retry.execute(file.id.value)).rejects.toMatchObject({
      code: 'FILE_UNAVAILABLE',
    })
    expect(file.status).toBe(FileStatus.PROCESSING)
    expect(usage.reservedBytes).toBe(5)
    expect(repos.entitlements.commitStorage).not.toHaveBeenCalled()
    await retry.execute(file.id.value)
    await retry.execute(file.id.value)
    expect(file.status).toBe(FileStatus.READY)
    expect(file.storageObject?.versionId).toBe('copy-v1')
    expect(usage.usedBytes).toBe(5)
    expect(usage.reservedBytes).toBe(0)
    expect(repos.entitlements.release).not.toHaveBeenCalled()
    expect(repos.entitlements.commitStorage).toHaveBeenCalledTimes(1)
    expect(storage.promote).not.toHaveBeenCalled()
  })
})
