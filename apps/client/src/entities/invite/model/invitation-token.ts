/** Accepts the same opaque invitation token as the workspace API. */
export function getInvitationToken(value: string | null): string | null {
  return value && /^[a-f0-9]{64}$/i.test(value) ? value : null
}
