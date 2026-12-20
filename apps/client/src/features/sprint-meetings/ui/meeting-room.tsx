'use client'

import '@livekit/components-styles'
import { useCallback, useState } from 'react'
import { ConnectionState, DisconnectReason, Room, Track } from 'livekit-client'
import {
  LiveKitRoom,
  ParticipantTile,
  RoomAudioRenderer,
  StartAudio,
  TrackToggle,
  useConnectionState,
  useTracks,
} from '@livekit/components-react'
import { Button } from '@/shared/ui/button'
import type { Admission } from '../api/meetings'

export interface MediaChoices {
  microphone: boolean
  camera: boolean
  microphoneId?: string
  cameraId?: string
}

/** Places shared screens above the participant grid and labels reconnection changes. */
function MeetingStage({
  leave,
  deviceError,
}: {
  leave: () => void
  deviceError: () => void
}) {
  const state = useConnectionState()
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ])
  const cameras = tracks.filter((track) => track.source === Track.Source.Camera)
  const screens = tracks.filter(
    (track) => track.source === Track.Source.ScreenShare
  )
  const connected = state === ConnectionState.Connected
  const teammatePresenting =
    screens.length > 0 && screens.every((track) => !track.participant.isLocal)
  return (
    <>
      <p role="status" className="capitalize">
        {state}
      </p>
      {screens.map((track) => (
        <div
          className="aspect-video overflow-hidden rounded-lg"
          key={track.participant.identity}
        >
          <ParticipantTile trackRef={track} />
        </div>
      ))}
      <div
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
        aria-label="Participants"
      >
        {cameras.map((track) => (
          <div
            key={track.participant.identity}
            className="aspect-video overflow-hidden rounded-lg"
          >
            <ParticipantTile trackRef={track} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <TrackToggle
          source={Track.Source.Microphone}
          disabled={!connected}
          onDeviceError={deviceError}
        >
          Microphone
        </TrackToggle>
        <TrackToggle
          source={Track.Source.Camera}
          disabled={!connected}
          onDeviceError={deviceError}
        >
          Camera
        </TrackToggle>
        {typeof navigator.mediaDevices?.getDisplayMedia === 'function' && (
          <TrackToggle
            source={Track.Source.ScreenShare}
            disabled={!connected || teammatePresenting}
            onDeviceError={deviceError}
          >
            Share screen
          </TrackToggle>
        )}
        {teammatePresenting && (
          <p role="status">
            A teammate is presenting. They can stop sharing to hand over.
          </p>
        )}
        <Button onClick={leave} variant="secondary">
          Leave meeting
        </Button>
      </div>
      <RoomAudioRenderer />
      <StartAudio label="Enable meeting audio" />
    </>
  )
}

/** Owns a single room connection and enables only the devices chosen in the lobby. */
export default function MeetingRoom({
  admission,
  choices,
  leave,
  disconnected,
}: {
  admission: Admission
  choices: MediaChoices
  leave: () => void
  disconnected: (message: string) => void
}) {
  const [room] = useState(
    () => new Room({ adaptiveStream: true, dynacast: true })
  )
  const [notice, setNotice] = useState('')
  const connectionError = useCallback(
    () =>
      disconnected(
        'Could not connect to the meeting. Check your connection and try joining again.'
      ),
    [disconnected]
  )
  const deviceError = () =>
    setNotice(
      'Could not share that device. You can keep listening or check browser permissions and try again.'
    )
  return (
    <LiveKitRoom
      room={room}
      serverUrl={admission.serverUrl}
      token={admission.token}
      audio={false}
      video={false}
      onConnected={() => {
        if (choices.microphone)
          void room.localParticipant
            .setMicrophoneEnabled(true, { deviceId: choices.microphoneId })
            .catch(deviceError)
        if (choices.camera)
          void room.localParticipant
            .setCameraEnabled(true, { deviceId: choices.cameraId })
            .catch(deviceError)
      }}
      onDisconnected={(reason) =>
        disconnected(
          reason === DisconnectReason.ROOM_DELETED
            ? 'The meeting room has closed.'
            : reason === DisconnectReason.PARTICIPANT_REMOVED
              ? 'Your access to this call has ended.'
              : 'You have disconnected from the meeting.'
        )
      }
      onError={connectionError}
      onMediaDeviceFailure={deviceError}
      data-lk-theme="default"
      className="!h-auto space-y-4 rounded-xl p-4"
    >
      {notice && <p role="alert">{notice}</p>}
      <MeetingStage leave={leave} deviceError={deviceError} />
    </LiveKitRoom>
  )
}
