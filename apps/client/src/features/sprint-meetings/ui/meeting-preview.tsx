'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { MediaDeviceMenu, usePreviewTracks } from '@livekit/components-react'
import { Track } from 'livekit-client'
import type { MediaChoices } from './meeting-room'
import '@livekit/components-styles'

/** Acquires only opted-in preview tracks and releases them when the lobby unmounts. */
export default function MeetingPreview({
  choices,
  change,
}: {
  choices: MediaChoices
  change: (choices: MediaChoices) => void
}) {
  const [error, setError] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const reportError = useCallback(
    () =>
      setError(
        'Device preview unavailable. Check your browser permissions or join with the devices off.'
      ),
    []
  )
  const tracks = usePreviewTracks(
    {
      audio: choices.microphone && { deviceId: choices.microphoneId },
      video: choices.camera && { deviceId: choices.cameraId },
    },
    reportError
  )
  const camera = tracks?.find((track) => track.kind === Track.Kind.Video)
  const microphone = tracks?.find((track) => track.kind === Track.Kind.Audio)
  useEffect(() => {
    const element = video.current
    if (!element || !camera || !choices.camera) return
    camera.attach(element)
    return () => {
      camera.detach(element)
    }
  }, [camera, choices.camera])
  return (
    <div data-lk-theme="default" className="space-y-2">
      {choices.camera && (
        <video
          aria-label="Your camera preview"
          className="max-h-56 rounded-lg"
          ref={video}
          playsInline
          muted
          autoPlay
        />
      )}
      {choices.camera && camera && (
        <MediaDeviceMenu
          kind="videoinput"
          aria-label="Select camera"
          requestPermissions={false}
          tracks={{ videoinput: camera }}
          initialSelection={choices.cameraId}
          onActiveDeviceChange={(_, cameraId) =>
            change({ ...choices, cameraId })
          }
        />
      )}
      {choices.microphone && microphone && (
        <MediaDeviceMenu
          kind="audioinput"
          aria-label="Select microphone"
          requestPermissions={false}
          tracks={{ audioinput: microphone }}
          initialSelection={choices.microphoneId}
          onActiveDeviceChange={(_, microphoneId) =>
            change({ ...choices, microphoneId })
          }
        />
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
