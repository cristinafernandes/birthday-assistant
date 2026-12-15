import { useEffect, useRef, useState } from 'react'

/** Records from the microphone. `seconds` counts up while recording. */
export function useRecorder() {
  const recorder = useRef<MediaRecorder>(null)
  const chunks = useRef<Blob[]>([])
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (!recording) return
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250)
    return () => clearInterval(timer)
  }, [recording])

  // Let go of the microphone when leaving the screen.
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), [])

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const media = new MediaRecorder(stream)
    chunks.current = []
    media.ondataavailable = (event) => chunks.current.push(event.data)
    media.start()
    recorder.current = media
    setSeconds(0)
    setRecording(true)
  }

  function stop(): Promise<Blob> {
    const media = recorder.current!
    return new Promise((resolve) => {
      media.onstop = () => {
        media.stream.getTracks().forEach((track) => track.stop())
        resolve(new Blob(chunks.current, { type: media.mimeType }))
      }
      media.stop()
      setRecording(false)
    })
  }

  return { recording, seconds, start, stop }
}
