import { Inject, Logger } from '@nestjs/common'
import { CreateWorkspaceInput, CreateWorkspaceOutput } from '../dtos'
import {
  type IWorkspaceRepository,
  WORKSPACE_REPOSITORY,
} from '../repository/workspace.repository.interface'
import { ICreateWorkspaceUseCase } from './create-workspace.interface'
import { WorkspaceAlreadyExistsException } from '../../domain/exceptions/workspace.exception'
import { UserId } from '@/modules/user/domain'
import {
  ROLE_REPOSITORY,
  type IRoleRepository,
} from '@/modules/authorization/application/repositories/role.repository'
import { RoleName } from '@/modules/authorization/domain/value-objects/role-name.vo'
import { SystemRole } from '@/modules/authorization/domain/enums/system-role.enum'
import {
  type ITransactionManager,
  TRANSACTION_MANAGER,
} from '@/shared/application'
import {
  type IProvisionWorkspace,
  PROVISION_WORKSPACE,
} from '../services/provision-workspace.service'
import { WorkspaceMapper } from '../mappers/workspace.mapper'

export class CreateWorkspaceUseCase implements ICreateWorkspaceUseCase {
  private readonly logger = new Logger()

  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaceRepository: IWorkspaceRepository,
    @Inject(PROVISION_WORKSPACE)
    private readonly provisionWorkspace: IProvisionWorkspace,
    @Inject(ROLE_REPOSITORY)
    private readonly roleRepository: IRoleRepository,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager
  ) {}

  async execute({
    name,
    slug,
    companySize,
    companyType,
    userId,
  }: CreateWorkspaceInput): Promise<CreateWorkspaceOutput> {
    const userIdResult = UserId.create(userId)
    const existingWorkspace = await this.workspaceRepository.findBySlug(slug)

    if (existingWorkspace) throw new WorkspaceAlreadyExistsException(slug)

    const workspaceAdmin = RoleName.create(SystemRole.WORKSPACE_ADMIN)

    const workspaceAdminRole = await this.roleRepository.findSystemRoleByName(
      workspaceAdmin.value
    )

    if (!workspaceAdminRole) {
      this.logger.error('Default Work Space Admin role is not found!')
      throw new Error(
        'Something went wrong while creating work space, Please try again later'
      )
    }

    const workspace = await this.transactionManager.executeTransaction(
      (session) =>
        this.provisionWorkspace.create(
          { name, slug, companySize, companyType, ownerId: userIdResult },
          workspaceAdminRole.id,
          { session }
        )
    )

    return { workspace: WorkspaceMapper.toOutputDto(workspace) }
  }
}
