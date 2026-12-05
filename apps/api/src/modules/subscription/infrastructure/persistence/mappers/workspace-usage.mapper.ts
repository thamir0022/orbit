import { WorkspaceUsage } from '../../../domain/entities/workspace-usage.entity'
import type { WorkspaceUsageModel } from '../schemas/workspace-usage.schema'

export class WorkspaceUsageMapper {
  static toPersistence(usage: WorkspaceUsage): WorkspaceUsageModel {
    return { id: usage.id, workspaceId: usage.workspaceId, ...usage.counts }
  }

  static toDomain(doc: WorkspaceUsageModel): WorkspaceUsage {
    return WorkspaceUsage.reconstitute(
      doc.id.toString(),
      doc.workspaceId.toString(),
      {
        projects: doc.projects,
        teams: doc.teams,
        members: doc.members,
        storageBytes: doc.storageBytes,
        reservedStorageBytes: doc.reservedStorageBytes,
      }
    )
  }
}
