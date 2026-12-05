import { TeamId } from '../../../domain/value-objects/team-id.vo'
import { Team } from '../../../domain/entities/team.entity'
import { TeamMapper } from '../../../application/mappers/team.mapper'
import {
  FindTeamByWorkspaceIdAndKeyProps,
  FindTeamByWorkspaceIdAndNameProps,
  TeamRepository,
} from '../../../application/ports/team-repository.port'
import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { TeamDocument, TeamModel } from '../schemas/team.schema'
import { Model } from 'mongoose'
import { ITransactionOptions } from '@/shared/application'
import { WorkspaceId } from '@/modules/workspace/domain'

@Injectable()
export class MongoTeamRepository implements TeamRepository {
  constructor(
    @InjectModel(TeamModel.name)
    private readonly teamModel: Model<TeamDocument>
  ) {}

  async findById(
    teamId: TeamId,
    options?: ITransactionOptions
  ): Promise<Team | null> {
    const document = await this.teamModel
      .findOne(
        {
          id: teamId.value,
          deletedAt: null,
        },
        null,
        {
          session: options?.session,
        }
      )
      .lean()
      .exec()

    return document ? TeamMapper.toDomainDto(document) : null
  }

  async findByWorkspaceId(
    workspaceId: WorkspaceId,
    options?: ITransactionOptions
  ): Promise<Team[]> {
    const documents = await this.teamModel
      .find(
        {
          workspaceId: workspaceId.value,
          deletedAt: null,
        },
        null,
        {
          session: options?.session,
        }
      )
      .sort({
        createdAt: -1,
      })
      .lean()
      .exec()

    return documents.map((doc) => TeamMapper.toDomainDto(doc))
  }

  async findByWorkspaceIdAndId(
    workspaceId: WorkspaceId,
    id: TeamId,
    options?: ITransactionOptions
  ): Promise<Team | null> {
    const team = await this.teamModel
      .findOne(
        {
          workspaceId: workspaceId.value,
          id: id.value,
          deletedAt: null,
        },
        null,
        {
          session: options?.session,
        }
      )
      .lean()
      .exec()

    return team ? TeamMapper.toDomainDto(team) : null
  }

  async findByWorkspaceIdAndKey(
    props: FindTeamByWorkspaceIdAndKeyProps,
    options?: ITransactionOptions
  ): Promise<Team | null> {
    const document = await this.teamModel
      .findOne(
        {
          workspaceId: props.workspaceId.value,
          key: props.key.value,
          deletedAt: null,
        },
        null,
        {
          session: options?.session,
        }
      )
      .exec()

    return document ? TeamMapper.toDomainDto(document) : null
  }

  async findByWorkspaceIdAndName(
    props: FindTeamByWorkspaceIdAndNameProps,
    options?: ITransactionOptions
  ): Promise<Team | null> {
    const document = await this.teamModel
      .findOne(
        {
          workspaceId: props.workspaceId.value,
          name: props.name,
          deletedAt: null,
        },
        null,
        {
          session: options?.session,
        }
      )
      .lean()
      .exec()

    return document ? TeamMapper.toDomainDto(document) : null
  }

  async save(team: Team, options?: ITransactionOptions): Promise<void> {
    const persistenceModel = TeamMapper.toPersistance(team)

    await this.teamModel
      .replaceOne(
        {
          id: persistenceModel.id,
          workspaceId: team.workspaceId.value,
        },
        persistenceModel,
        {
          upsert: true,
          runValidators: true,
          session: options?.session,
        }
      )
      .exec()
  }

  async delete(teamId: TeamId, options?: ITransactionOptions): Promise<void> {
    await this.teamModel
      .deleteOne(
        {
          id: teamId.value,
          deletedAt: null,
        },
        {
          session: options?.session,
        }
      )
      .exec()
  }
}
