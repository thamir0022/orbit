/** Server-side connection settings for the meeting provider. */
export interface MeetingMediaConfig {
  url: string
  key: string
  secret: string
  workspaceIds: ReadonlySet<string>
}

/** Enables meetings only when all server-side settings describe a secure WebSocket origin. */
export function readMeetingMediaConfig(
  settings: Record<string, unknown>
): MeetingMediaConfig | null {
  const {
    LIVEKIT_URL: url,
    LIVEKIT_API_KEY: key,
    LIVEKIT_API_SECRET: secret,
  } = settings
  if ([url, key, secret].every((value) => value === undefined || value === ''))
    return null
  if (
    typeof url !== 'string' ||
    !URL.canParse(url) ||
    typeof key !== 'string' ||
    !key.trim() ||
    typeof secret !== 'string' ||
    !secret.trim()
  ) {
    throw new Error('LiveKit requires a secure URL, API key and secret')
  }
  const origin = new URL(url)
  if (
    origin.protocol !== 'wss:' ||
    origin.username ||
    origin.password ||
    origin.pathname !== '/' ||
    origin.search ||
    origin.hash
  ) {
    throw new Error('LIVEKIT_URL must be a secure WebSocket origin')
  }
  const pilot = settings.MEETING_WORKSPACE_IDS ?? ''
  if (typeof pilot !== 'string')
    throw new Error('Invalid meeting workspace list')
  const ids = pilot
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  if (
    ids.some(
      (id) =>
        !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          id
        )
    )
  )
    throw new Error('MEETING_WORKSPACE_IDS requires workspace UUIDs')
  return {
    url: origin.origin,
    key,
    secret,
    workspaceIds: new Set(ids.map((id) => id.toLowerCase())),
  }
}
