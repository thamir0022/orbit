import { Module } from '@nestjs/common'
import { CREATE_PLATFORM_ADMIN_USE_CASE } from './application/usecases/create-platform-admin.interface'
import { CreatePlatformAdminUseCase } from './application/usecases/create-platform-admin.usecase'
import { UserModule } from '../user/user.module'
import { AuthorizationModule } from '../authorization/authorization.module'
import { SecurityModule } from '@/shared/infrastructure/security/security.module'
import { MongoDbModule } from '@/shared/infrastructure'
import { PlatformAdminGuard } from '../subscription/presentation/guards/platform-admin.guard'
import { PlatformAdminController } from './presentation/platform-admin.controller'
import { MongooseModule } from '@nestjs/mongoose'
import {
  UserModel,
  UserSchema,
} from '../user/infrastructure/persistence/schema/user.schema'
import {
  WorkspaceModel,
  WorkspaceSchema,
} from '../workspace/infrastructure/persistence/schema/workspace.schema'
import { DASHBOARD_READER } from './application/dashboard-reader'
import { MongoDashboardReader } from './infrastructure/mongo-dashboard-reader'
import { DashboardController } from './presentation/dashboard.controller'

@Module({
  imports: [
    UserModule,
    AuthorizationModule,
    SecurityModule,
    MongoDbModule,
    MongooseModule.forFeature([
      { name: UserModel.name, schema: UserSchema },
      { name: WorkspaceModel.name, schema: WorkspaceSchema },
    ]),
  ],
  controllers: [PlatformAdminController, DashboardController],
  providers: [
    PlatformAdminGuard,
    { provide: DASHBOARD_READER, useClass: MongoDashboardReader },
    {
      provide: CREATE_PLATFORM_ADMIN_USE_CASE,
      useClass: CreatePlatformAdminUseCase,
    },
  ],
})
export class PlatformAdminModule {}
