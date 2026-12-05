import { ValidationPipe } from '@nestjs/common'
import {
  CreateSubscriptionPlanDto,
  UpdateSubscriptionPlanDto,
} from './subscription-plan.dto'

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
})
const patch = (value: unknown) =>
  pipe.transform(value, { type: 'body', metatype: UpdateSubscriptionPlanDto })

describe('plan management request validation', () => {
  it('accepts sparse nested edits and distinguishes zero from unlimited', async () => {
    await expect(
      patch({
        limits: { projects: null, teams: 0 },
        features: { sprints: false },
        trialDays: 0,
      })
    ).resolves.toMatchObject({
      limits: { projects: null, teams: 0 },
      features: { sprints: false },
      trialDays: 0,
    })
  })
  it.each([
    { limits: { workItems: 5 } },
    { limits: { sprints: 1 } },
    { limits: { documents: 10 } },
    { limits: { comments: 0 } },
    { limits: { notifications: 2 } },
    { name: null },
    { features: { sprints: null } },
    { limits: null },
    { limits: { storageBytes: -1 } },
    { limits: { projects: 1.25 } },
    { limits: { unknown: 10 } },
    { features: { unknown: true } },
    { features: [] },
    { code: 'new' },
    { updatedBy: 'someone' },
    { monthlyPrice: '499' },
    { annualPrice: Number.MAX_SAFE_INTEGER + 1 },
    { providerPlanRefs: {} },
    { available: null },
  ])('rejects invalid edits %j', async (value) => {
    await expect(patch(value)).rejects.toThrow()
  })
  it('requires an explicit setting for every quota and flag at creation', async () => {
    await expect(
      pipe.transform(
        {
          code: 'custom',
          name: 'Custom',
          description: '',
          displayOrder: 0,
          monthlyPrice: 25,
          annualPrice: 250,
          trialDays: 0,
          available: true,
          limits: {},
          features: {},
        },
        { type: 'body', metatype: CreateSubscriptionPlanDto }
      )
    ).rejects.toThrow()
  })
})
