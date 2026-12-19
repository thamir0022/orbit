import { TokenVerifier } from 'livekit-server-sdk'
import { readMeetingMediaConfig } from '@/shared/infrastructure/config/validation/meeting-media.config'
import { LiveKitMeetingMedia } from './livekit-meeting-media'

/** Verifies signed room grants and the fail-closed configuration without a provider account. */
describe('LiveKit meeting media', () => {
  const config = {
    url: 'wss://orbit-example.livekit.cloud',
    key: 'fixture',
    workspaceIds: new Set<string>(),
    secret: 'x'.repeat(40),
  }

  it('issues a scoped participant grant without disclosing the Orbit session', async () => {
    const media = new LiveKitMeetingMedia(config)
    const { token, serverUrl } = await media.grant(
      'first',
      'user-one',
      'session-private',
      'Nia'
    )
    const claims = await new TokenVerifier(config.key, config.secret).verify(
      token
    )
    expect(serverUrl).toBe(config.url)
    expect(claims.name).toBe('Nia')
    expect(claims.video).toMatchObject({
      room: 'orbit-meeting-first',
      roomJoin: true,
      canPublishData: false,
      canSubscribe: true,
    })
    expect(claims.video?.roomAdmin).toBeFalsy()
    expect(claims.video?.roomCreate).toBeFalsy()
    expect(JSON.stringify(claims)).not.toContain('session-private')
  })

  it('disables unconfigured meetings and rejects partial or insecure configuration', async () => {
    expect(readMeetingMediaConfig({})).toBeNull()
    expect(() => readMeetingMediaConfig({ LIVEKIT_URL: config.url })).toThrow()
    expect(() =>
      readMeetingMediaConfig({
        LIVEKIT_URL: 'ws://host',
        LIVEKIT_API_KEY: config.key,
        LIVEKIT_API_SECRET: config.secret,
      })
    ).toThrow()
    await expect(
      new LiveKitMeetingMedia(null).grant('m', 'u', 's')
    ).rejects.toMatchObject({ httpStatusCode: 503 })
  })
})
