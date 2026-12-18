import { createHmac } from 'node:crypto'
import { RazorpaySandboxGateway } from './razorpay-sandbox.gateway'

/** Exercises the documented signatures with isolated test credentials. */
describe('RazorpaySandboxGateway', () => {
  const credentials = {
    keyId: 'rzp_test_fixture',
    keySecret: 'test-api-secret',
    webhookSecret: 'test-webhook-secret',
  }
  const gateway = new RazorpaySandboxGateway(credentials)
  afterEach(() => jest.restoreAllMocks())

  it('checks the recurring plan amount before creating a mandate', async () => {
    const upstream = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({
        id: 'plan_1',
        entity: 'plan',
        period: 'yearly',
        interval: 1,
        item: { amount: 100, currency: 'INR' },
      })
    )
    await expect(
      gateway.createRecurringSubscription({
        planReference: 'plan_1',
        interval: 'annual',
        amountMinor: 499000,
        cycles: 5,
        purchaseId: 'purchase-1',
      })
    ).rejects.toThrow()
    expect(upstream).toHaveBeenCalledTimes(1)
  })
  it('creates the agreed number of annual cycles without an upfront charge', async () => {
    const upstream = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        Response.json({
          id: 'plan_1',
          entity: 'plan',
          period: 'yearly',
          interval: 1,
          item: { amount: 499000, currency: 'INR' },
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          id: 'sub_1',
          entity: 'subscription',
          plan_id: 'plan_1',
          total_count: 5,
          quantity: 1,
          status: 'created',
        })
      )
    await expect(
      gateway.createRecurringSubscription({
        planReference: 'plan_1',
        interval: 'annual',
        amountMinor: 499000,
        cycles: 5,
        purchaseId: 'purchase-1',
      })
    ).resolves.toBe('sub_1')
    expect(upstream).toHaveBeenLastCalledWith(
      'https://api.razorpay.com/v1/subscriptions',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          plan_id: 'plan_1',
          total_count: 5,
          quantity: 1,
          customer_notify: 1,
          notes: { purchase_id: 'purchase-1' },
        }),
      })
    )
  })

  it('creates an INR order for the exact prepaid price and receipt', async () => {
    const fetchOrder = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({
        entity: 'order',
        id: 'order_1',
        currency: 'INR',
        amount: 49900,
        receipt: 'purchase-1',
      })
    )
    await expect(gateway.createOrder('purchase-1', 49900)).resolves.toBe(
      'order_1'
    )
    expect(fetchOrder).toHaveBeenCalledWith(
      'https://api.razorpay.com/v1/orders',
      expect.objectContaining({
        method: 'POST',
        redirect: 'error',
        body: JSON.stringify({
          amount: 49900,
          currency: 'INR',
          receipt: 'purchase-1',
        }),
      })
    )
  })

  it('checks capture against the original order, amount, currency and payment ID', async () => {
    const payment = {
      entity: 'payment',
      id: 'pay_1',
      order_id: 'order_1',
      status: 'captured',
      amount: 49900,
      currency: 'INR',
    }
    const fetchPayment = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json(payment))
      .mockResolvedValueOnce(Response.json({ ...payment, amount: 1 }))
      .mockResolvedValueOnce(
        Response.json({ ...payment, status: 'authorized' })
      )
    await expect(
      gateway.isOrderPaymentCaptured('order_1', 'pay_1', 49900)
    ).resolves.toBe(true)
    await expect(
      gateway.isOrderPaymentCaptured('order_1', 'pay_1', 49900)
    ).resolves.toBe(false)
    await expect(
      gateway.isOrderPaymentCaptured('order_1', 'pay_1', 49900)
    ).resolves.toBe(false)
    expect(fetchPayment).toHaveBeenCalledTimes(3)
  })

  it('translates a verified event without persisting the full payment payload', () => {
    const body = JSON.stringify({
      event: 'payment.captured',
      created_at: 1700000000,
      payload: {
        payment: {
          entity: {
            id: 'pay_1',
            order_id: 'order_1',
            email: 'customer@example.test',
          },
        },
      },
    })
    const event = gateway.readWebhook(
      Buffer.from(body),
      sign(body, credentials.webhookSecret),
      'event-1'
    )
    expect(event).toMatchObject({
      provider: 'razorpay_test',
      providerEventId: 'event-1',
      providerPaymentId: 'pay_1',
      providerOrderId: 'order_1',
    })
    expect(JSON.stringify(event)).not.toContain('customer@example.test')
    expect(() =>
      gateway.readWebhook(Buffer.from(body), 'invalid', 'event-1')
    ).toThrow()
  })

  /** Generates a provider signature for the exact bytes in a fixture. */
  function sign(message: string, key = credentials.keySecret) {
    return createHmac('sha256', key).update(message).digest('hex')
  }

  it('rejects live and partially configured credentials', () => {
    expect(
      () =>
        new RazorpaySandboxGateway({
          ...credentials,
          keyId: 'rzp_live_fixture',
        })
    ).toThrow()
    expect(
      () => new RazorpaySandboxGateway({ ...credentials, webhookSecret: '' })
    ).toThrow()
  })

  it('authenticates order and subscription confirmations in their respective field order', () => {
    expect(
      gateway.verifyCheckout('order', 'order_1', 'pay_1', sign('order_1|pay_1'))
    ).toBe(true)
    expect(
      gateway.verifyCheckout(
        'subscription',
        'sub_1',
        'pay_1',
        sign('pay_1|sub_1')
      )
    ).toBe(true)
    expect(
      gateway.verifyCheckout('order', 'order_2', 'pay_1', sign('order_1|pay_1'))
    ).toBe(false)
  })

  it('verifies the unmodified webhook bytes with the distinct webhook secret', () => {
    const body = '{ "event": "payment.captured" }'
    const signature = sign(body, credentials.webhookSecret)
    expect(gateway.verifyWebhook(Buffer.from(body), signature)).toBe(true)
    expect(
      gateway.verifyWebhook(Buffer.from(body.trimEnd() + ' '), signature)
    ).toBe(false)
    expect(gateway.verifyWebhook(Buffer.from(body), sign(body))).toBe(false)
    expect(gateway.verifyWebhook(Buffer.from(body), signature + 'zz')).toBe(
      false
    )
  })
})
