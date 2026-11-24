import { model } from 'mongoose'
import { DomainException } from '@/shared/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { UserId } from '@/modules/user/domain'
import type { RichTextDocument } from '@/shared/domain/rich-text/rich-text.types'
import { ProjectMapper } from '../../infrastructure/persistance/mongoose/mappers/project.mapper'
import {
  ProjectModel,
  ProjectSchema,
} from '../../infrastructure/persistance/mongoose/schemas/project.schema'
import { Project } from '../entities/project.entity'
import { ProjectDescription } from './project-description.vo'
import { ProjectKey } from './project-key.vo'

const brief: RichTextDocument = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Goals' }],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Deliver', marks: [{ type: 'bold' }] }],
    },
  ],
}

describe('project descriptions', () => {
  it('stores only the rich description and preserves it across unrelated edits', () => {
    const projects = model<ProjectModel>(
      'ProjectDescriptionSpec',
      ProjectSchema
    )
    const project = Project.create({
      name: 'Orbit',
      key: ProjectKey.create('ORB'),
      workspaceId: WorkspaceId.create(),
      createdBy: UserId.create(),
      descriptionContent: brief,
    })
    expect(ProjectMapper.toPersistence(project)).not.toHaveProperty(
      'description'
    )
    const restored = ProjectMapper.toDomain(
      projects.hydrate(ProjectMapper.toPersistence(project))
    )
    expect(restored.descriptionContent).toEqual(brief)
    restored.update({ name: 'Renamed' })
    expect(restored.descriptionContent).toEqual(brief)
    restored.update({
      descriptionContent: { type: 'doc', content: [{ type: 'paragraph' }] },
    })
    expect(restored.descriptionContent).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    })
  })

  it('rejects invalid block nesting, unsafe links and oversized text', () => {
    const invalid: RichTextDocument[] = [
      { type: 'doc', content: [{ type: 'text', text: 'Missing paragraph' }] },
      {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'link',
                marks: [
                  { type: 'link', attrs: { href: 'javascript:alert(1)' } },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'x'.repeat(1001) }],
          },
        ],
      },
    ]
    for (const document of invalid) {
      expect(() => ProjectDescription.create(document)).toThrow(DomainException)
    }
  })
})
