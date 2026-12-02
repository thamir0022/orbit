import { z } from 'zod'
import { sprintContentField } from '@/entities/sprint/model/sprint-content'

/** Validates sprint planning fields before serializing local dates to ISO. */
export const CreateSprintSchema = z
  .object({
    name: z.string().trim().max(120),
    goal: sprintContentField(500),
    description: sprintContentField(5000),
    startDate: z.iso.date('Choose a start date.'),
    endDate: z.iso.date('Choose an end date.'),
  })
  .refine((value) => value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'End date must be on or after the start date.',
  })

export type CreateSprintFormValues = z.infer<typeof CreateSprintSchema>
