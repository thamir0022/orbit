import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import type { ClientSession, Model } from 'mongoose'
import { UUID } from 'mongodb'
import type {
  ReservationCounter,
  UsageTransaction,
} from '../../../application/subscription-entitlement.port'
import type { UsageCounts } from '../../../domain/entities/workspace-usage.entity'
import { WorkspaceInvitationStatus } from '@/modules/workspace/domain/enums/workspace-invitation-status.enum'
import type { ITransactionOptions } from '@/shared/application/ports/transaction-manager.interface'
import type { IWorkspaceUsageRepository } from '../../../application/repositories/workspace-usage.repository'
import type { WorkspaceUsage } from '../../../domain/entities/workspace-usage.entity'
import { WorkspaceUsageModel } from '../schemas/workspace-usage.schema'
import { WorkspaceUsageMapper } from '../mappers/workspace-usage.mapper'

@Injectable()
export class MongoWorkspaceUsageRepository implements IWorkspaceUsageRepository {
  constructor(
    @InjectModel(WorkspaceUsageModel.name)
    private readonly model: Model<WorkspaceUsageModel>
  ) {}

  async expirePendingInvitations(
    workspaceId: string,
    options: UsageTransaction
  ) {
    const now = new Date()
    const result = await this.model.db
      .collection('workspace_invitations')
      .updateMany(
        {
          workspaceId: new UUID(workspaceId),
          status: WorkspaceInvitationStatus.PENDING,
          expiresAt: { $lte: now },
        },
        { $set: { status: WorkspaceInvitationStatus.EXPIRED, updatedAt: now } },
        options
      )
    return result.modifiedCount
  }

  async findEffectiveCounts(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<UsageCounts | null> {
    const read = async (session: ClientSession) => {
      const usage = await this.findByWorkspaceId(workspaceId, { session })
      if (!usage) return null
      const expired = await this.model.db
        .collection('workspace_invitations')
        .countDocuments(
          {
            workspaceId: new UUID(workspaceId),
            status: WorkspaceInvitationStatus.PENDING,
            expiresAt: { $lte: new Date() },
          },
          { session }
        )
      return { ...usage.counts, members: usage.counts.members - expired }
    }
    // Keep usage and expiring reservations on the same view of committed writes.
    if (options?.session?.inTransaction()) return read(options.session)
    const snapshot = { readConcern: { level: 'snapshot' as const } }
    if (options?.session) return options.session.withTransaction(read, snapshot)
    return this.model.db.transaction(read, snapshot)
  }

  async tryConsume(
    workspaceId: string,
    counter: ReservationCounter,
    amount: number,
    ceiling: number,
    options: UsageTransaction
  ) {
    const used =
      counter === 'reservedStorageBytes'
        ? { $add: ['$storageBytes', '$reservedStorageBytes'] }
        : '$' + counter
    const result = await this.model
      .updateOne(
        { workspaceId, $expr: { $lte: [used, ceiling - amount] } },
        { $inc: { [counter]: amount } },
        options
      )
      .exec()
    return result.modifiedCount === 1
  }

  async tryRelease(
    workspaceId: string,
    counter: keyof UsageCounts,
    amount: number,
    options: UsageTransaction
  ) {
    const floor = counter === 'members' ? 1 : 0
    const result = await this.model
      .updateOne(
        { workspaceId, [counter]: { $gte: amount + floor } },
        { $inc: { [counter]: -amount } },
        options
      )
      .exec()
    return result.modifiedCount === 1
  }

  async commitStorage(
    workspaceId: string,
    reserved: number,
    actual: number,
    options: UsageTransaction
  ) {
    const result = await this.model
      .updateOne(
        { workspaceId, reservedStorageBytes: { $gte: reserved } },
        { $inc: { reservedStorageBytes: -reserved, storageBytes: actual } },
        options
      )
      .exec()
    return result.modifiedCount === 1
  }

  async findByWorkspaceId(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<WorkspaceUsage | null> {
    const record = await this.model
      .findOne({ workspaceId })
      .session(options?.session ?? null)
      .exec()
    return record ? WorkspaceUsageMapper.toDomain(record) : null
  }

  async insert(
    record: WorkspaceUsage,
    options?: ITransactionOptions
  ): Promise<void> {
    await new this.model(WorkspaceUsageMapper.toPersistence(record)).save(
      options
    )
  }
}
