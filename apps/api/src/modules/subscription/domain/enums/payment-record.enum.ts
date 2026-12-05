/** A provider-confirmed payment attempt in the workspace's billing history. */
export enum PaymentStatus {
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
}

export enum WebhookStatus {
  PENDING = 'pending',
  PROCESSED = 'processed',
  FAILED = 'failed',
}
