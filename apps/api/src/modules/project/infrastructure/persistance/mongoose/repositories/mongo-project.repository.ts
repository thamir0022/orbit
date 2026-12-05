import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'

import {
  FindProjectByWorkspaceIdAndKeyProps,
  ProjectRepository,
} from '../../../../application/ports/project-repository.port'
import { ProjectModel } from '../schemas/project.schema'

import { ITransactionOptions } from '@/shared/application'

import { ProjectId } from '../../../../domain'
import { Project } from '../../../../domain/entities/project.entity'
import { ProjectMapper } from '../mappers/project.mapper'
import { WorkspaceId } from '@/modules/workspace/domain'

@Injectable()
export class MongoProjectRepository implements ProjectRepository {
  constructor(
    @InjectModel(ProjectModel.name)
    private readonly projectModel: Model<ProjectModel>
  ) {}

  async findById(
    id: ProjectId,
    options?: ITransactionOptions
  ): Promise<Project | null> {
    const query = this.projectModel.findOne({
      id: id.value,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    const document = await query.exec()

    return document ? ProjectMapper.toDomain(document) : null
  }

  async findByWorkspaceIdAndKey(
    props: FindProjectByWorkspaceIdAndKeyProps,
    options?: ITransactionOptions
  ): Promise<Project | null> {
    const query = this.projectModel.findOne({
      workspaceId: props.workspaceId.value,
      key: props.key.value,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    const document = await query.exec()

    return document ? ProjectMapper.toDomain(document) : null
  }

  async findByWorkspaceIdAndId(
    props: { readonly workspaceId: WorkspaceId; readonly projectId: ProjectId },
    options?: ITransactionOptions
  ): Promise<Project | null> {
    const query = this.projectModel.findOne({
      workspaceId: props.workspaceId.value,
      id: props.projectId.value,
      deletedAt: null,
    })

    if (options?.session) query.session(options.session)

    const document = await query.exec()
    return document ? ProjectMapper.toDomain(document) : null
  }

  async save(entity: Project, options?: ITransactionOptions): Promise<void> {
    const persistence = ProjectMapper.toPersistence(entity)

    const query = this.projectModel.replaceOne(
      {
        id: entity.projectId.value,
        workspaceId: entity.workspaceId.value,
      },
      persistence,
      {
        upsert: true,
        timestamps: false,
      }
    )

    if (options?.session) {
      query.session(options.session)
    }

    await query.exec()
  }

  async delete(id: ProjectId, options?: ITransactionOptions): Promise<void> {
    const query = this.projectModel.deleteOne({
      id: id.value,
    })

    if (options?.session) {
      query.session(options.session)
    }

    await query.exec()
  }
}
