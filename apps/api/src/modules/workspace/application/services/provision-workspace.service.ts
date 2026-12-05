import { Inject, Injectable } from '@nestjs/common'
import type { ITransactionOptions } from '@/shared/application'
import {
  PROVISION_WORKSPACE_SUBSCRIPTION,
  type IProvisionWorkspaceSubscription,
} from '@/modules/subscription/application/provision-workspace-subscription'
import {
  Workspace,
  WorkspaceId,
  WorkspaceMember,
  type CreateWorkspaceProps,
} from '../../domain'
import type { RoleId } from '@/modules/authorization/domain/value-objects/role-id.vo'
import {
  WORKSPACE_REPOSITORY,
  type IWorkspaceRepository,
} from '../repository/workspace.repository.interface'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type IWorkspaceMemberRepository,
} from '../repository/workspace-member.repository.interface'

export const PROVISION_WORKSPACE = Symbol('PROVISION_WORKSPACE')

type NewWorkspace = Omit<
  CreateWorkspaceProps,
  'id' | 'defaultPlanId' | 'subscriptionId'
>

export interface IProvisionWorkspace {
  create(
    input: NewWorkspace,
    roleId: RoleId,
    options: Required<ITransactionOptions>
  ): Promise<Workspace>
}

/** Shared write path for sign-up and authenticated workspace creation. */
@Injectable()
export class ProvisionWorkspaceService implements IProvisionWorkspace {
  constructor(
    @Inject(PROVISION_WORKSPACE_SUBSCRIPTION)
    private readonly subscriptions: IProvisionWorkspaceSubscription,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: IWorkspaceMemberRepository
  ) {}

  async create(
    input: NewWorkspace,
    roleId: RoleId,
    options: Required<ITransactionOptions>
  ): Promise<Workspace> {
    const id = WorkspaceId.create()
    const { planId, subscriptionId } = await this.subscriptions.provision(
      id.value,
      options
    )
    const workspace = Workspace.create({
      ...input,
      id,
      defaultPlanId: planId,
      subscriptionId,
    })
    const owner = WorkspaceMember.create({
      workspaceId: id,
      userId: input.ownerId,
      roleId,
    })
    await this.workspaces.save(workspace, options)
    await this.members.save(owner, options)
    return workspace
  }
}
