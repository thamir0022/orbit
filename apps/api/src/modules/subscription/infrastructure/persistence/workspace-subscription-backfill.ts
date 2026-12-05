import { Inject, Injectable } from '@nestjs/common'
import { InjectConnection } from '@nestjs/mongoose'
import type { Connection, ClientSession } from 'mongoose'
import { Binary, UUID } from 'mongodb'
import {
  TRANSACTION_MANAGER,
  type ITransactionManager,
} from '@/shared/application'
import {
  WorkspaceMemberStatus,
  WorkspaceInvitationStatus,
} from '@/modules/workspace/domain/enums'
import { FileScopeType } from '@/modules/file/domain/enums/file.enum'
import {
  PROVISION_WORKSPACE_SUBSCRIPTION,
  type IProvisionWorkspaceSubscription,
} from '../../application/provision-workspace-subscription'
import type { UsageCounts } from '../../domain/entities/workspace-usage.entity'

interface LegacyWorkspace {
  id: Binary
  ownerId: string
  planId: string
  subscriptionId?: string
}

/** Backfills each workspace in its own transaction so interrupted runs can be resumed. */
@Injectable()
export class WorkspaceSubscriptionBackfill {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager,
    @Inject(PROVISION_WORKSPACE_SUBSCRIPTION)
    private readonly provisioner: IProvisionWorkspaceSubscription
  ) {}

  async run(): Promise<number> {
    const workspaces = this.connection.collection<LegacyWorkspace>('workspaces')
    const cursor = workspaces.find({}, { projection: { _id: 1 } })
    let visited = 0
    try {
      for await (const { _id } of cursor) {
        await this.transactions.executeTransaction(
          async (session) => {
            const workspace = await workspaces.findOne({ _id }, { session })
            if (!workspace) return
            const workspaceId = workspace.id.toUUID()
            const now = new Date()
            await this.connection
              .collection('workspace_invitations')
              .updateMany(
                {
                  workspaceId,
                  status: WorkspaceInvitationStatus.PENDING,
                  expiresAt: { $lte: now },
                },
                {
                  $set: {
                    status: WorkspaceInvitationStatus.EXPIRED,
                    updatedAt: now,
                  },
                },
                { session }
              )
            const counts = await this.measure(
              workspaceId,
              workspace.ownerId,
              session,
              now
            )
            const refs = await this.provisioner.provision(
              workspaceId.toString(),
              { session },
              () => Promise.resolve(counts)
            )
            // Earlier releases took a one-time snapshot. Repair drift before enabling live writes.
            await this.connection.collection('workspace_usage').updateOne(
              {
                workspaceId,
                $or: Object.entries<number>({ ...counts }).map(
                  ([key, value]) => ({
                    [key]: { $ne: value },
                  })
                ),
              },
              { $set: { ...counts, updatedAt: now } },
              { session }
            )
            if (
              workspace.planId !== refs.planId ||
              workspace.subscriptionId !== refs.subscriptionId
            ) {
              await workspaces.updateOne(
                { _id },
                { $set: { ...refs, updatedAt: new Date() } },
                { session }
              )
            }
          },
          { retryTransient: true }
        )
        visited++
      }
    } finally {
      await cursor.close()
    }
    return visited
  }

  private async measure(
    workspaceId: UUID,
    ownerId: string,
    session: ClientSession,
    now: Date
  ): Promise<UsageCounts> {
    const options = { session }
    const resources = { workspaceId, deletedAt: null }
    const projects = await this.connection
      .collection('projects')
      .countDocuments(resources, options)
    const teams = await this.connection
      .collection('teams')
      .countDocuments(resources, options)
    const otherMembers = await this.connection
      .collection('workspace_members')
      .countDocuments(
        {
          workspaceId,
          userId: { $ne: new UUID(ownerId) },
          status: WorkspaceMemberStatus.ACTIVE,
        },
        options
      )
    const invitations = await this.connection
      .collection('workspace_invitations')
      .countDocuments(
        {
          workspaceId,
          status: WorkspaceInvitationStatus.PENDING,
          expiresAt: { $gt: now },
        },
        options
      )
    // FileModule accounts for each physical file once and tracks pending upload reservations.
    const storage = await this.connection
      .collection<{ usedBytes: number; reservedBytes: number }>(
        'file_storage_usage'
      )
      .findOne(
        {
          'scope.type': FileScopeType.WORKSPACE,
          'scope.id': workspaceId,
        },
        options
      )
    return {
      projects,
      teams,
      members: 1 + otherMembers + invitations,
      storageBytes: storage?.usedBytes ?? 0,
      reservedStorageBytes: storage?.reservedBytes ?? 0,
    }
  }
}
