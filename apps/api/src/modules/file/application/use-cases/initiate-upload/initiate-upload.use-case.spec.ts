import {
  File,
  StorageObjectRef,
  StorageUsage,
  UploadSession,
  UploadSessionStatus,
} from '@/modules/file/domain'
import type { IFileConfig } from '../../ports/file-config.port'
import type { FileAuthorizationPort } from '../../ports/file-authorization.port'
import { FileUploadPurpose } from '../../ports/file-upload-policy.port'
import type { ObjectStoragePort } from '../../ports/object-storage.port'
import type {
  FileRepositorySet,
  FileUnitOfWork,
} from '../../ports/repositories/file-unit-of-work.port'
import type { StorageObjectKeyFactoryPort } from '../../ports/storage-object-key-factory.port'
import type { FileRepository } from '../../ports/repositories/file-repository.port'
import type { UploadSessionRepository } from '../../ports/repositories/upload-session-repository.port'
import { CompleteUpload } from '../complete-upload/complete-upload.use-case'
import { DefaultFileUploadPolicy } from '../../policies/default-file-upload-policy'
import {
  InitiateUpload,
  type InitiateUploadInput,
} from './initiate-upload.use-case'

const workspaceId = '01a135b2-ae9f-7302-a34f-a24f9d900871'
const actor = { userId: '01a135b2-ae9e-7671-a9a1-78f4deab4ee8', workspaceId }
const input: InitiateUploadInput = {
  actor,
  scope: 'workspace',
  purpose: FileUploadPurpose.ATTACHMENT,
  originalName: 'example.txt',
  mimeType: 'text/plain',
  sizeBytes: 5,
  target: null,
}

function setup() {
  let file: File
  let session: UploadSession
  let usage: StorageUsage
  const files = {
    insert: jest.fn((record: File) => {
      file = record
    }),
    findById: jest.fn(() => ({ entity: file, revision: 0 })),
    update: jest.fn(),
  }
  const uploads = {
    insert: jest.fn((record: UploadSession) => {
      session = record
    }),
    findById: jest.fn(() => ({ entity: session, revision: 0 })),
    update: jest.fn(),
  }
  const ledger = {
    insert: jest.fn((record: StorageUsage) => {
      usage = record
    }),
    findByScope: jest.fn(() => usage && { entity: usage, revision: 0 }),
    update: jest.fn(),
  }
  const entitlements = { consume: jest.fn(), release: jest.fn() }
  const transaction = { session: {} }
  const unit: FileUnitOfWork = {
    execute: (fn) =>
      fn({
        files,
        uploads,
        usage: ledger,
        entitlements,
        transaction,
      } as unknown as FileRepositorySet),
  }
  const storage = {
    createSingleUpload: jest.fn().mockResolvedValue({ expiresAt: new Date() }),
    inspect: jest.fn(),
  }
  const keys = {
    staging: () =>
      StorageObjectRef.create({ locationId: 'primary', key: 'staging/test' }),
  }
  const auth = {
    assertCanUpload: jest.fn(),
    assertCanCompleteUpload: jest.fn(),
  }
  const initiate = new InitiateUpload(
    unit,
    storage as unknown as ObjectStoragePort,
    keys as unknown as StorageObjectKeyFactoryPort,
    auth as unknown as FileAuthorizationPort,
    new DefaultFileUploadPolicy(),
    { uploadExpiresInSeconds: 60, userQuotaBytes: 6 } as IFileConfig
  )
  return {
    initiate,
    auth,
    entitlements,
    files,
    uploads,
    storage,
    ledger,
    transaction,
    usage: () => usage,
    session: () => session,
    complete: new CompleteUpload(
      uploads as unknown as UploadSessionRepository,
      files as unknown as FileRepository,
      auth as unknown as FileAuthorizationPort,
      unit,
      storage as unknown as ObjectStoragePort,
      { enqueueVerify: jest.fn() }
    ),
  }
}

describe('Upload reservation', () => {
  it('authorizes and commits the workspace reservation and upload session before signing', async () => {
    const { initiate, auth, entitlements, uploads, storage, transaction } =
      setup()
    await initiate.execute(input)
    expect(entitlements.consume).toHaveBeenCalledWith(
      workspaceId,
      'reservedStorageBytes',
      5,
      transaction
    )
    expect(auth.assertCanUpload.mock.invocationCallOrder[0]).toBeLessThan(
      entitlements.consume.mock.invocationCallOrder[0]
    )
    expect(uploads.insert.mock.invocationCallOrder[0]).toBeLessThan(
      storage.createSingleUpload.mock.invocationCallOrder[0]
    )
  })

  it('propagates a workspace quota failure before creating a grant or file', async () => {
    const { initiate, entitlements, storage, files } = setup()
    const limit = new Error('plan limit')
    entitlements.consume.mockRejectedValue(limit)
    await expect(initiate.execute(input)).rejects.toBe(limit)
    expect(storage.createSingleUpload).not.toHaveBeenCalled()
    expect(files.insert).not.toHaveBeenCalled()
  })

  it('holds the reservation while staging is empty and releases it once for a known size mismatch', async () => {
    const { initiate, complete, storage, entitlements, session, usage } =
      setup()
    const { uploadSessionId: sessionId } = await initiate.execute(input)
    storage.inspect
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ sizeBytes: 6, etag: 'etag' })
    await expect(complete.execute({ actor, sessionId })).rejects.toThrow(
      'missing'
    )
    expect(session().status).toBe(UploadSessionStatus.INITIATED)
    expect(usage().reservedBytes).toBe(5)
    await expect(complete.execute({ actor, sessionId })).rejects.toThrow(
      'incorrect size'
    )
    expect(session().status).toBe(UploadSessionStatus.ABORTED)
    expect(usage().reservedBytes).toBe(0)
    await expect(complete.execute({ actor, sessionId })).rejects.toThrow(
      'no longer active'
    )
    expect(entitlements.release).toHaveBeenCalledTimes(1)
  })

  it('aborts and releases both ledgers if signing fails', async () => {
    const { initiate, entitlements, storage, transaction, usage, session } =
      setup()
    storage.createSingleUpload.mockRejectedValue(new Error('signing failed'))
    await expect(initiate.execute(input)).rejects.toThrow('signing failed')
    expect(session().status).toBe(UploadSessionStatus.ABORTED)
    expect(usage().reservedBytes).toBe(0)
    expect(entitlements.release).toHaveBeenCalledWith(
      workspaceId,
      'reservedStorageBytes',
      5,
      transaction
    )
  })

  it('withholds a delayed grant that would outlive its storage reservation', async () => {
    const { initiate, storage, usage, session, entitlements } = setup()
    jest.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') })
    try {
      storage.createSingleUpload.mockImplementation(() => {
        jest.advanceTimersByTime(90_000)
        return Promise.resolve({ expiresAt: new Date(Date.now() + 60_000) })
      })
      await expect(initiate.execute(input)).rejects.toMatchObject({
        code: 'FILE_EXPIRED_UPLOAD',
      })
      expect(session().status).toBe(UploadSessionStatus.ABORTED)
      expect(usage().reservedBytes).toBe(0)
      expect(entitlements.release).toHaveBeenCalledTimes(1)
    } finally {
      jest.useRealTimers()
    }
  })

  it('applies only the personal quota to profile avatars, including with an active workspace', async () => {
    const { initiate, entitlements, usage } = setup()
    const avatar = {
      ...input,
      scope: 'user' as const,
      purpose: FileUploadPurpose.USER_AVATAR,
      originalName: 'me.png',
      mimeType: 'image/png',
    }
    await initiate.execute(avatar)
    await expect(initiate.execute(avatar)).rejects.toThrow(
      'Storage quota exceeded'
    )
    expect(usage().reservedBytes).toBe(5)
    expect(entitlements.consume).not.toHaveBeenCalled()
  })
})
