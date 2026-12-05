import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { getConnectionToken } from '@nestjs/mongoose'
import type { Connection } from 'mongoose'
import { PlanSeeder } from '@/modules/subscription/application/plan-seeder'
import { WorkspaceSubscriptionBackfill } from '@/modules/subscription/infrastructure/persistence/workspace-subscription-backfill'
import { SubscriptionFoundationModule } from '../modules/subscription-foundation.module'

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(
    SubscriptionFoundationModule
  )
  try {
    const connection = app.get<Connection>(getConnectionToken())
    await Promise.all(
      connection
        .modelNames()
        .map((name) => connection.model(name).createIndexes())
    )
    await app.get(PlanSeeder).seed()
    const visited = await app.get(WorkspaceSubscriptionBackfill).run()
    Logger.log(
      `Subscription catalog seeded and ${visited} workspaces checked.`,
      'SubscriptionFoundation'
    )
  } finally {
    await app.close()
  }
}

void bootstrap()
