import { createHmac } from 'node:crypto'
import type { Server } from 'node:http'
import type { SubscriptionWebhook } from '../../domain/entities/subscription-webhook.entity'
import type { INestApplication } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { GlobalExceptionFilter } from '@/shared/presentation/filters/global-exception.filter'
import { PAYMENT_GATEWAY } from '../../application/payment-gateway.port'
import { ReceivePaymentWebhook } from '../../application/receive-payment-webhook'
import { SUBSCRIPTION_WEBHOOK_REPOSITORY } from '../../application/repositories/subscription-webhook.repository'
import { RazorpaySandboxGateway } from '../../infrastructure/razorpay/razorpay-sandbox.gateway'
import { RazorpayWebhookController } from './razorpay-webhook.controller'

/** Exercises signature verification through Nest's JSON parser and the actual HTTP route. */
describe('sandbox webhook HTTP delivery', () => {
  let app: INestApplication
  const inbox = { record: jest.fn<Promise<void>, [SubscriptionWebhook]>() }
  const secret = 'test-delivery-secret'
  const body =
    '{ "event": "order.paid", "created_at": 1700000000, "payload": {"order":{"entity":{"id":"order_1"}}} }'
  const signature = createHmac('sha256', secret).update(body).digest('hex')

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RazorpayWebhookController],
      providers: [
        ReceivePaymentWebhook,
        {
          provide: PAYMENT_GATEWAY,
          useValue: new RazorpaySandboxGateway({
            keyId: 'rzp_test_fixture',
            keySecret: 'test-api',
            webhookSecret: secret,
          }),
        },
        { provide: SUBSCRIPTION_WEBHOOK_REPOSITORY, useValue: inbox },
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
      ],
    }).compile()
    app = module.createNestApplication({ rawBody: true, logger: false })
    app.setGlobalPrefix('api/v1')
    await app.init()
  })
  afterAll(() => app.close())
  beforeEach(() => inbox.record.mockReset())

  /** Sends a literal payload so whitespace is preserved in the signature test. */
  function deliver(payload: string) {
    return request(app.getHttpServer() as Server)
      .post('/api/v1/billing/webhooks/razorpay/test')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', 'event-1')
      .send(payload)
  }

  it('records the signed order reference before acknowledging', async () => {
    await deliver(body).expect(200)
    expect(inbox.record.mock.calls[0][0].details).toMatchObject({
      providerOrderId: 'order_1',
      status: 'pending',
    })
  })
  it('rejects a reserialized payload before persistence', async () => {
    await deliver(JSON.stringify(JSON.parse(body))).expect(401)
    expect(inbox.record).not.toHaveBeenCalled()
  })
  it('returns a retryable failure when durable receipt fails', async () => {
    inbox.record.mockRejectedValueOnce(new Error('Inbox unavailable'))
    await deliver(body).expect(500)
  })
})
