import { applyDecorators } from '@nestjs/common'
import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  Equals,
  IsBoolean,
  IsInt,
  IsObject,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import type {
  PlanFeatures,
  PlanLimits,
} from '@/modules/subscription/domain/value-objects/plan-terms.vo'

function Quantity(description?: string) {
  return applyDecorators(
    ApiProperty({
      type: Number,
      minimum: 0,
      maximum: Number.MAX_SAFE_INTEGER,
      description,
    }),
    IsInt(),
    Min(0),
    Max(Number.MAX_SAFE_INTEGER)
  )
}

function Quota() {
  return applyDecorators(
    ApiProperty({
      type: Number,
      nullable: true,
      minimum: 0,
      maximum: Number.MAX_SAFE_INTEGER,
      description: 'Use null for unlimited.',
    }),
    ValidateIf((_, value: unknown) => value !== null),
    IsInt(),
    Min(0),
    Max(Number.MAX_SAFE_INTEGER)
  )
}

function UnmeteredQuota() {
  return applyDecorators(
    ApiProperty({
      type: Number,
      nullable: true,
      enum: [null],
      description:
        'Always null. Configure access with the corresponding feature flag.',
    }),
    Equals(null)
  )
}

class PlanLimitsDto implements PlanLimits {
  @Quota()
  projects!: number | null

  @Quota()
  teams!: number | null

  @Quota()
  members!: number | null

  @Quota()
  storageBytes!: number | null

  @UnmeteredQuota()
  workItems!: null

  @UnmeteredQuota()
  documents!: null

  @UnmeteredQuota()
  sprints!: null

  @UnmeteredQuota()
  comments!: null

  @UnmeteredQuota()
  notifications!: null
}

class PlanFeaturesDto implements PlanFeatures {
  @ApiProperty()
  @IsBoolean()
  workItems!: boolean

  @ApiProperty()
  @IsBoolean()
  documents!: boolean

  @ApiProperty()
  @IsBoolean()
  sprints!: boolean

  @ApiProperty()
  @IsBoolean()
  comments!: boolean

  @ApiProperty()
  @IsBoolean()
  notifications!: boolean
}

export class CreateSubscriptionPlanDto {
  @ApiProperty({ example: 'starter' })
  @Matches(/^[a-z][a-z0-9-]*$/)
  code!: string

  @ApiProperty()
  @IsString()
  name!: string

  @ApiProperty()
  @IsString()
  description!: string

  @Quantity()
  displayOrder!: number

  @Quantity('Monthly price in INR paise.')
  monthlyPrice!: number

  @Quantity('Full annual price in INR paise.')
  annualPrice!: number

  @Quantity('Trial duration in days. Zero disables new trials.')
  trialDays!: number

  @ApiProperty()
  @IsBoolean()
  available!: boolean

  @ApiProperty({ type: PlanLimitsDto })
  @IsObject()
  @ValidateNested()
  @Type(() => PlanLimitsDto)
  limits!: PlanLimitsDto

  @ApiProperty({ type: PlanFeaturesDto })
  @IsObject()
  @ValidateNested()
  @Type(() => PlanFeaturesDto)
  features!: PlanFeaturesDto
}

class UpdateLimitsDto extends PartialType(PlanLimitsDto, {
  skipNullProperties: false,
}) {}
class UpdateFeaturesDto extends PartialType(PlanFeaturesDto, {
  skipNullProperties: false,
}) {}

/** Missing fields are retained. Explicit null is supported only for individual quotas. */
export class UpdateSubscriptionPlanDto extends PartialType(
  OmitType(CreateSubscriptionPlanDto, ['code', 'limits', 'features'] as const),
  { skipNullProperties: false }
) {
  @ApiPropertyOptional({ type: UpdateLimitsDto })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateLimitsDto)
  limits?: UpdateLimitsDto

  @ApiPropertyOptional({ type: UpdateFeaturesDto })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateFeaturesDto)
  features?: UpdateFeaturesDto
}
