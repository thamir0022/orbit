import { Module } from '@nestjs/common'
import { APP_CONFIG, IAppConfig, MongoDbModule } from '@/shared/infrastructure'
import { RedisModule } from '@/shared/infrastructure'
import { UserModule } from '@/modules/user/user.module'
import { GlobalExceptionFilter } from '@/shared/presentation/filters/global-exception.filter'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core'
import { AuthenticationModule } from './modules/authentication/authentication.module'
import { AppConfigModule } from './shared/infrastructure/config/config.module'
import { MailModule } from './modules/mail/mail.module'
import { ResponseInterceptor } from './shared/presentation/intercepters/response.intercepter'
import { WorkspaceModule } from './modules/workspace/workspace.module'
import { SharedModule } from './shared/shared.module'
import { SecurityModule } from './shared/infrastructure/security/security.module'
import { AuthorizationModule } from './modules/authorization/authorization.module'
import { PlatformAdminModule } from './modules/platform-admin/platform-admin.module'
import { SubscriptionModule } from './modules/subscription/subscription.module'
import { ProjectModule } from './modules/project/project.module'
import { createObserveModule } from '@nestjs/observe'
import { TeamModule } from './modules/team/team.module'
import { SprintModule } from './modules/sprint/sprint.module'
import { MeetingModule } from './modules/meeting/meeting.module'
import { WorkItemModule } from './modules/workitem/work-item.module'
import { DocumentModule } from './modules/document/document.module'
import { NotificationModule } from './modules/notification/notification.module'
import { RealtimeModule } from './modules/realtime/realtime.module'
import { EventEmitterModule } from '@nestjs/event-emitter'
import { FileModule } from './modules/file/file.module'
import { CommentModule } from './modules/comment/comment.module'

export const { ObserveModule, ObserveInstrument } = createObserveModule()
@Module({
  imports: [
    // App Configuration
    AppConfigModule,

    EventEmitterModule.forRoot(),

    // Infrastructure
    MongoDbModule,
    RedisModule,
    SecurityModule,

    // Shared
    SharedModule,

    // Features Module
    AuthenticationModule,
    AuthorizationModule,
    UserModule,
    MailModule,
    WorkspaceModule,
    PlatformAdminModule,
    SubscriptionModule,
    ProjectModule,
    TeamModule,
    SprintModule,
    MeetingModule,
    WorkItemModule,
    DocumentModule,
    NotificationModule,
    RealtimeModule,
    FileModule,
    CommentModule,

    // NestJs Observability
    ObserveModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: IAppConfig) => ({
        appKey: config.observeAppKey,
        appSecret: config.observeAppSecret,
        serviceId: 'orbit-api',
        debug: true,
      }),
    }),
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
  ],
})
export class AppModule {}
