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
import { AdminUserAccountsController } from './presentation/admin-user-accounts.controller'
import {
  ADMIN_PROFILE_WRITER,
  AdminUserAccounts,
} from './application/admin-user-accounts'
import { AuthenticationModule } from '../authentication/authentication.module'
import { ADMIN_WORKSPACES } from './application/admin-workspaces'
import { AdminWorkspacesController } from './presentation/admin-workspaces.controller'
import {
  WorkspaceMemberModel,
  WorkspaceMemberSchema,
} from '../workspace/infrastructure/persistence/schema/workspace-member.schema'

@Module({
  imports: [
    AuthenticationModule,
    UserModule,
    AuthorizationModule,
    SecurityModule,
    MongoDbModule,
    MongooseModule.forFeature([
      { name: UserModel.name, schema: UserSchema },
      { name: WorkspaceModel.name, schema: WorkspaceSchema },
      { name: WorkspaceMemberModel.name, schema: WorkspaceMemberSchema },
    ]),
  ],
  controllers: [
    PlatformAdminController,
    DashboardController,
    AdminUserAccountsController,
    AdminWorkspacesController,
  ],
  providers: [
    PlatformAdminGuard,
    { provide: DASHBOARD_READER, useClass: MongoDashboardReader },
    { provide: ADMIN_PROFILE_WRITER, useExisting: DASHBOARD_READER },
    { provide: ADMIN_WORKSPACES, useExisting: DASHBOARD_READER },
    AdminUserAccounts,
    {
      provide: CREATE_PLATFORM_ADMIN_USE_CASE,
      useClass: CreatePlatformAdminUseCase,
    },
  ],
})
export class PlatformAdminModule {}
