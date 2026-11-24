import type { JSONContent } from '@tiptap/core'
import { descriptionText } from '@/entities/project/model/project-description'
import { z } from 'zod'

import {
  ProjectPriority,
  ProjectStage,
  ProjectType,
} from '@/entities/project/model/project.types'

const optionalDate = z
  .string()
  .optional()
  .refine(
    (value) => {
      if (!value) {
        return true
      }

      return !Number.isNaN(new Date(`${value}T00:00:00`).getTime())
    },
    {
      message: 'Invalid date',
    }
  )

export const CreateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'Project name should have mininum 3 letters')
      .max(50, 'Project name is too long'),

    descriptionContent: z
      .custom<JSONContent>(
        (value) =>
          typeof value === 'object' &&
          value !== null &&
          'type' in value &&
          value.type === 'doc'
      )
      .refine(
        (value) => descriptionText(value).length <= 1000,
        'Project description must be at most 1000 characters.'
      )
      .optional(),

    type: z.enum(ProjectType).optional(),

    stage: z.enum(ProjectStage).optional(),

    priority: z.enum(ProjectPriority).optional(),

    leadId: z.uuidv7().nullable().optional(),

    startDate: optionalDate,

    targetEndDate: optionalDate,
  })
  .refine(
    (values) => {
      if (!values.startDate || !values.targetEndDate) {
        return true
      }

      return (
        new Date(`${values.targetEndDate}T00:00:00`).getTime() >=
        new Date(`${values.startDate}T00:00:00`).getTime()
      )
    },
    {
      path: ['targetEndDate'],
      message: 'Target date must be on or after the start date',
    }
  )

export type CreateProjectFormValues = z.infer<typeof CreateProjectSchema>
