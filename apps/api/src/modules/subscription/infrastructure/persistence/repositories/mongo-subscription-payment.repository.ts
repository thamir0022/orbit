import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import type { Model } from 'mongoose'
import type { ITransactionOptions } from '@/shared/application'
import type { ISubscriptionPaymentRepository } from '../../../application/repositories/subscription-payment.repository'
import type { SubscriptionPayment } from '../../../domain/entities/subscription-payment.entity'
import { SubscriptionPaymentModel } from '../schemas/subscription-payment.schema'
import { SubscriptionPaymentMapper } from '../mappers/subscription-payment.mapper'

@Injectable()
export class MongoSubscriptionPaymentRepository implements ISubscriptionPaymentRepository {
  constructor(
    @InjectModel(SubscriptionPaymentModel.name)
    private readonly model: Model<SubscriptionPaymentModel>
  ) {}

  async insert(
    payment: SubscriptionPayment,
    options?: ITransactionOptions
  ): Promise<void> {
    await new this.model(SubscriptionPaymentMapper.toPersistence(payment)).save(
      options
    )
  }

  async findByProviderPaymentId(
    workspaceId: string,
    provider: string,
    providerPaymentId: string,
    options?: ITransactionOptions
  ): Promise<SubscriptionPayment | null> {
    const row = await this.model
      .findOne({ workspaceId, provider, providerPaymentId }, null, options)
      .exec()
    return row ? SubscriptionPaymentMapper.toDomain(row) : null
  }
}
