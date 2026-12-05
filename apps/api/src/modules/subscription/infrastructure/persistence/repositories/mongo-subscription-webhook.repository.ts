import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import type { Model } from 'mongoose'
import type { ITransactionOptions } from '@/shared/application'
import type { ISubscriptionWebhookRepository } from '../../../application/repositories/subscription-webhook.repository'
import type { SubscriptionWebhook } from '../../../domain/entities/subscription-webhook.entity'
import { SubscriptionWebhookModel } from '../schemas/subscription-webhook.schema'
import { SubscriptionWebhookMapper } from '../mappers/subscription-webhook.mapper'
import { WebhookStatus } from '../../../domain/enums/payment-record.enum'

@Injectable()
export class MongoSubscriptionWebhookRepository implements ISubscriptionWebhookRepository {
  constructor(
    @InjectModel(SubscriptionWebhookModel.name)
    private readonly model: Model<SubscriptionWebhookModel>
  ) {}

  async record(
    event: SubscriptionWebhook,
    options?: ITransactionOptions
  ): Promise<SubscriptionWebhook> {
    const values = SubscriptionWebhookMapper.toPersistence(event)
    const row = await this.model
      .findOneAndUpdate(
        { provider: values.provider, providerEventId: values.providerEventId },
        { $setOnInsert: values },
        {
          ...options,
          upsert: true,
          returnDocument: 'after',
          runValidators: true,
        }
      )
      .orFail()
      .exec()
    return SubscriptionWebhookMapper.toDomain(row)
  }

  async finish(
    provider: string,
    providerEventId: string,
    status: WebhookStatus.PROCESSED | WebhookStatus.FAILED,
    options?: ITransactionOptions
  ): Promise<boolean> {
    const result = await this.model
      .updateOne(
        { provider, providerEventId, status: { $ne: WebhookStatus.PROCESSED } },
        { $set: { status } },
        options
      )
      .exec()
    return result.modifiedCount === 1
  }
}
