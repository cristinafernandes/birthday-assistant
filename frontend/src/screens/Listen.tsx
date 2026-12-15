import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, ApiError } from '../api'
import { Icon } from '../Icon'
import { useRecorder } from '../useRecorder'

const MIC = 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0M12 18v3'
const STOP = 'M7 7h10v10H7z'

type Answer = { transcript: string; reply: string }

/** Opened from the home-screen shortcut: starts listening straight away, then shows the answer. */
export function Listen() {
  const recorder = useRecorder()
  const [state, setState] = useState<'ready' | 'sending' | 'blocked'>('ready')
  const [answer, setAnswer] = useState<Answer>()
  const [error, setError] = useState('')
  const startedOnce = useRef(false)

  async function start() {
    setAnswer(undefined)
    setError('')
    try {
      await recorder.start()
    } catch (failure) {
      // Blocked microphones show how to fix it; other failures leave the button to try again.
      if (failure instanceof DOMException && failure.name === 'NotAllowedError') setState('blocked')
      else setError('The microphone did not start. Tap the button to try again.')
    }
  }

  useEffect(() => {
    if (startedOnce.current) return // React runs effects twice in development
    startedOnce.current = true
    start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function stopAndSend() {
    const audio = await recorder.stop()
    setState('sending')
    try {
      setAnswer(await api.chatByVoice(audio))
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.detail
          ? failure.detail
          : 'Could not reach the assistant. Check that the app is running on your laptop.',
      )
    }
    setState('ready')
  }

  const time = `${Math.floor(recorder.seconds / 60)}:${String(recorder.seconds % 60).padStart(2, '0')}`

  if (state === 'blocked') {
    return (
      <div className="listen">
        <h1>Talk</h1>
        <p role="alert">
          The microphone is blocked. Allow it in your browser's site settings, then open this page again.
        </p>
        <Link className="primary" to="/assistant">
          Type instead
        </Link>
      </div>
    )
  }

  return (
    <div className="listen">
      <h1>Talk</h1>
      <p role="status" className="muted">
        {recorder.recording
          ? `Listening ${time}. Tap to send.`
          : state === 'sending'
            ? 'Thinking…'
            : answer || error
              ? 'Tap to talk again.'
              : 'Tap to talk.'}
      </p>
      <button
        className={`talk ${recorder.recording ? 'recording' : ''}`}
        aria-label={recorder.recording ? 'Stop and send' : 'Start talking'}
        disabled={state === 'sending'}
        onClick={recorder.recording ? stopAndSend : start}
      >
        <Icon d={recorder.recording ? STOP : MIC} />
      </button>
      {answer && (
        <ol className="chat" aria-label="Answer">
          {answer.transcript && <li className="user">{answer.transcript}</li>}
          <li className="assistant">{answer.reply}</li>
        </ol>
      )}
      {error && <p role="alert">{error}</p>}
      <Link className="text-link" to="/assistant">
        Open the chat
      </Link>
    </div>
  )
}
