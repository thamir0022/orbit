import { Inject, Injectable, Logger } from '@nestjs/common'
import { CompleteRegistrationInput, CompleteRegistrationOutput } from '../dto'
import { ICompleteRegistrationUseCase } from './complete-registration.interface'
import {
  AUTH_SERVICE,
  type IAuthService,
} from '../services/auth.service.interface'
import { SignUpSessionNotFoundException } from '../../domain/exceptions/auth.exception'
import {
  AccountAlreadyExistsException,
  AuthProvider,
  Email,
  InvalidEmailException,
  InvalidPasswordException,
  Password,
  User,
} from '@/modules/user/domain'
import { RedeemWorkspaceInvitationService } from '@/modules/workspace/application/services/redeem-workspace-invitation.service'
import {
  type ITransactionManager,
  TRANSACTION_MANAGER,
} from '@/shared/application'
import {
  USER_REPOSITORY,
  type IUserRepository,
} from '@/modules/user/application'
import {
  type IWorkspaceInvitationService,
  WORKSPACE_INVITATION_SERVICE,
} from '@/modules/workspace/application/services/workspace-invitation.service.interface'
import {
  APPLICATION_EVENT_PUBLISHER,
  ApplicationEventPublisher,
} from '@/shared/application/events/application-event-publisher.port'
import {
  USER_REGISTERED_EVENT,
  UserRegisteredEvent,
} from '@/modules/user/application/events/user-registered.event'

@Injectable()
export class CompleteRegistrationUseCase implements ICompleteRegistrationUseCase {
  private readonly logger = new Logger(CompleteRegistrationUseCase.name)

  constructor(
    @Inject(AUTH_SERVICE)
    private readonly authService: IAuthService,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    private readonly redemption: RedeemWorkspaceInvitationService,
    @Inject(WORKSPACE_INVITATION_SERVICE)
    private readonly invitationService: IWorkspaceInvitationService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager,
    @Inject(APPLICATION_EVENT_PUBLISHER)
    private readonly eventPublisher: ApplicationEventPublisher
  ) {}

  async execute({
    registrationToken,
    invitationToken,
    firstName,
    lastName,
    password,
    clientInfo,
  }: CompleteRegistrationInput): Promise<CompleteRegistrationOutput> {
    const signUpSession =
      await this.authService.getOnboardingState(registrationToken)

    if (!signUpSession) throw new SignUpSessionNotFoundException()

    const emailResult = Email.create(signUpSession.email)

    if (emailResult.isFailure)
      throw new InvalidEmailException(emailResult.error)

    const passwordResult = Password.create(password)

    if (passwordResult.isFailure)
      throw new InvalidPasswordException(passwordResult.error)

    const tokenHash = this.invitationService.hashToken(invitationToken)

    const passwordHash = await this.authService.hashPassword(
      passwordResult.value
    )

    const newUser = User.create({
      firstName,
      lastName,
      email: emailResult.value,
      emailVerified: signUpSession.isEmailVerified,
      passwordHash: Password.fromHashed(passwordHash),
      authProvider: AuthProvider.EMAIL,
    })

    newUser.recordLogin()

    const { workspace, invitation } =
      await this.transactionManager.executeTransaction(
        async (session) => {
          const options = { session }
          const existingUser = await this.userRepository.findByEmail(
            emailResult.value,
            options
          )
          if (existingUser)
            throw new AccountAlreadyExistsException(emailResult.value)
          const result = await this.redemption.redeem(
            tokenHash,
            newUser,
            options
          )
          await this.userRepository.save(newUser, options)
          return result
        },
        { retryTransient: true }
      )

    this.logger.log(
      `Workspace member registered. workspaceId=${workspace.id.value}, userId=${newUser.id.value}, invitationId=${invitation.id.value}`
    )

    this.eventPublisher.publish(USER_REGISTERED_EVENT, {
      userId: newUser.id.value,
    } satisfies UserRegisteredEvent)

    await this.authService.completeOnboardingFlow(registrationToken)

    const jti = this.authService.generateSecureToken()

    const sid = await this.authService.createSession({
      userId: newUser.id,
      email: newUser.email,
      jti,
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent,
    })

    const refreshToken = await this.authService.createRefreshToken({
      jti,
      sub: newUser.id.value,
      sid,
    })

    const expiresIn = this.authService.extractTokenExpiry(refreshToken)

    return {
      slug: workspace.slug,
      refreshToken,
      expiresIn,
    }
  }
}
