/** Server-only credentials for the test merchant. */
export interface RazorpaySandboxCredentials {
  keyId: string
  keySecret: string
  webhookSecret: string
}

/** Leaves billing disabled until all three sandbox credentials are supplied. */
export function readRazorpaySandboxConfig(
  config: Record<string, unknown>
): RazorpaySandboxCredentials | null {
  const {
    RAZORPAY_TEST_KEY_ID: keyId,
    RAZORPAY_TEST_KEY_SECRET: keySecret,
    RAZORPAY_TEST_WEBHOOK_SECRET: webhookSecret,
  } = config
  if (
    [keyId, keySecret, webhookSecret].every(
      (value) => value === undefined || value === ''
    )
  )
    return null
  if (
    typeof keyId !== 'string' ||
    !/^rzp_test_[a-zA-Z0-9]+$/.test(keyId) ||
    typeof keySecret !== 'string' ||
    !keySecret.trim() ||
    typeof webhookSecret !== 'string' ||
    !webhookSecret.trim() ||
    webhookSecret === keySecret
  ) {
    throw new Error(
      'Razorpay requires a test key ID and separate API and webhook secrets'
    )
  }
  return { keyId, keySecret, webhookSecret }
}
