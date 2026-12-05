import { Module } from '@nestjs/common'
import { SubscriptionCoreModule } from '@/modules/subscription/subscription-core.module'
import { WorkspaceSubscriptionBackfill } from '@/modules/subscription/infrastructure/persistence/workspace-subscription-backfill'
import { TRANSACTION_MANAGER } from '@/shared/application'
import { AppConfigModule } from '@/shared/infrastructure/config/config.module'
import { MongoDbModule } from '@/shared/infrastructure/database/mongodb.module'
import { TransactionManager } from '@/shared/infrastructure/database/transaction-manager'

@Module({
  imports: [AppConfigModule, MongoDbModule, SubscriptionCoreModule],
  providers: [
    WorkspaceSubscriptionBackfill,
    { provide: TRANSACTION_MANAGER, useClass: TransactionManager },
  ],
})
export class SubscriptionFoundationModule {}
