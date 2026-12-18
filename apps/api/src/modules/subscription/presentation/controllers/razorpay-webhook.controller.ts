import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  type RawBodyRequest,
} from '@nestjs/common'
import type { Request } from 'express'
import { Public } from '@/shared/presentation/decorators/public.decorator'
import { ReceivePaymentWebhook } from '../../application/receive-payment-webhook'

/** Receives signed notifications from the Razorpay Test Mode dashboard. */
@Controller('billing/webhooks/razorpay/test')
export class RazorpayWebhookController {
  /** Connects the provider-specific HTTP headers to the subscription use case. */
  constructor(private readonly receive: ReceivePaymentWebhook) {}

  /** Acknowledges a delivery after the verified event has been stored in MongoDB. */
  @Public()
  @Post()
  @HttpCode(200)
  async accept(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature?: string,
    @Headers('x-razorpay-event-id') eventId?: string
  ): Promise<void> {
    if (!request.rawBody) throw new BadRequestException('Webhook body required')
    await this.receive.execute(request.rawBody, signature ?? '', eventId ?? '')
  }
}
