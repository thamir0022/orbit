import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import type { Model } from 'mongoose'
import { DomainException } from '@/shared/domain/exceptions/domain.exception'
import type { ITransactionOptions } from '@/shared/application/ports/transaction-manager.interface'
import type { ISubscriptionPlanRepository } from '../../../application/repositories/subscription-plan.repository'
import type { SubscriptionPlan } from '../../../domain/entities/subscription-plan.entity'
import { SubscriptionPlanMapper } from '../mappers/subscription-plan.mapper'
import { SubscriptionPlanModel } from '../schemas/subscription-plan.schema'

@Injectable()
export class MongoSubscriptionPlanRepository implements ISubscriptionPlanRepository {
  constructor(
    @InjectModel(SubscriptionPlanModel.name)
    private readonly plans: Model<SubscriptionPlanModel>
  ) {}

  async list(): Promise<SubscriptionPlan[]> {
    const rows = await this.plans
      .find()
      .sort({ displayOrder: 1, code: 1 })
      .exec()
    return rows.map((row) => SubscriptionPlanMapper.toDomain(row))
  }

  async insert(plan: SubscriptionPlan, actorId: string): Promise<void> {
    try {
      await this.plans.create({
        ...SubscriptionPlanMapper.toPersistence(plan),
        createdBy: actorId,
        updatedBy: actorId,
      })
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 11000) {
        throw new DomainException({
          code: 'SUBSCRIPTION_PLAN_ALREADY_EXISTS',
          message: 'A plan with this identifier already exists',
          statusCode: 409,
        })
      }
      throw error
    }
  }

  async update(plan: SubscriptionPlan, actorId: string): Promise<void> {
    const { id, code, ...settings } = SubscriptionPlanMapper.toPersistence(plan)
    // Seed rows created before admin editing have no stored revision.
    const revisionFilter =
      plan.revision === 0
        ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] }
        : { revision: plan.revision }
    const result = await this.plans
      .updateOne(
        { id, code, ...revisionFilter },
        { $set: { ...settings, updatedBy: actorId }, $inc: { revision: 1 } },
        { runValidators: true }
      )
      .exec()
    if (!result.matchedCount) {
      throw new DomainException({
        code: 'SUBSCRIPTION_PLAN_EDIT_CONFLICT',
        message: 'This plan changed during the edit. Reload it and retry.',
        statusCode: 409,
      })
    }
  }

  async findByCode(
    code: string,
    options?: ITransactionOptions
  ): Promise<SubscriptionPlan | null> {
    const plan = await this.plans.findOne({ code }, null, options).exec()
    return plan ? SubscriptionPlanMapper.toDomain(plan) : null
  }

  async findById(
    id: string,
    options?: ITransactionOptions
  ): Promise<SubscriptionPlan | null> {
    const plan = await this.plans.findOne({ id }, null, options).exec()
    return plan ? SubscriptionPlanMapper.toDomain(plan) : null
  }

  async insertIfMissing(
    plan: SubscriptionPlan,
    options?: ITransactionOptions
  ): Promise<void> {
    const now = new Date()
    const values = SubscriptionPlanMapper.toPersistence(plan)
    await this.plans
      .updateOne(
        { code: plan.code },
        { $setOnInsert: { ...values, createdAt: now, updatedAt: now } },
        { ...options, upsert: true, timestamps: false, runValidators: true }
      )
      .exec()
  }
}
