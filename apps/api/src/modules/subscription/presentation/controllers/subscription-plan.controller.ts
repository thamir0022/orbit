import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import {
  MANAGE_SUBSCRIPTION_PLANS,
  type IManageSubscriptionPlans,
} from '@/modules/subscription/application/manage-subscription-plans'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import { SessionAuth } from '@/shared/presentation/decorators/session-auth.decorator'
import { PlatformAdminGuard } from '../guards/platform-admin.guard'
import {
  CreateSubscriptionPlanDto,
  UpdateSubscriptionPlanDto,
} from '../dtos/subscription-plan.dto'

@ApiTags('Platform admin subscription plans')
@Controller('platform-admin/subscription-plans')
@SessionAuth()
@UseGuards(PlatformAdminGuard)
export class SubscriptionPlanController {
  constructor(
    @Inject(MANAGE_SUBSCRIPTION_PLANS)
    private readonly plans: IManageSubscriptionPlans
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List all plans, including inactive offers, in display order',
  })
  list() {
    return this.plans.list()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a subscription plan' })
  get(@Param('id', new ParseUUIDPipe({ version: '7' })) id: string) {
    return this.plans.get(id)
  }

  @Post()
  @ApiOperation({ summary: 'Create a subscription plan' })
  create(
    @Body() input: CreateSubscriptionPlanDto,
    @CurrentAuth('userId') actorId: string
  ) {
    return this.plans.create(input, actorId)
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Edit plan terms or set availability for future purchases',
  })
  update(
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() changes: UpdateSubscriptionPlanDto,
    @CurrentAuth('userId') actorId: string
  ) {
    return this.plans.update(id, changes, actorId)
  }
}
