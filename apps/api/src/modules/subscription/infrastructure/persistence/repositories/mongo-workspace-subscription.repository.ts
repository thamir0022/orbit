import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import type { Model } from 'mongoose'
import type { ITransactionOptions } from '@/shared/application/ports/transaction-manager.interface'
import type { IWorkspaceSubscriptionRepository } from '../../../application/repositories/workspace-subscription.repository'
import type { WorkspaceSubscription } from '../../../domain/entities/workspace-subscription.entity'
import { WorkspaceSubscriptionModel } from '../schemas/workspace-subscription.schema'
import { WorkspaceSubscriptionMapper } from '../mappers/workspace-subscription.mapper'

@Injectable()
export class MongoWorkspaceSubscriptionRepository implements IWorkspaceSubscriptionRepository {
  constructor(
    @InjectModel(WorkspaceSubscriptionModel.name)
    private readonly model: Model<WorkspaceSubscriptionModel>
  ) {}

  async findByWorkspaceId(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<WorkspaceSubscription | null> {
    const record = await this.model
      .findOne({ workspaceId })
      .session(options?.session ?? null)
      .exec()
    return record ? WorkspaceSubscriptionMapper.toDomain(record) : null
  }

  async insert(
    record: WorkspaceSubscription,
    options?: ITransactionOptions
  ): Promise<void> {
    await new this.model(
      WorkspaceSubscriptionMapper.toPersistence(record)
    ).save(options)
  }
}
