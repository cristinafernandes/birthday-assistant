import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, ApiError, type ChatMessage } from '../api'
import { Icon } from '../Icon'
import { useRecorder } from '../useRecorder'

const STORAGE_KEY = 'conversation' // kept while the browser tab is open

const MIC = 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0M12 18v3'
const STOP = 'M7 7h10v10H7z'
const SEND = 'M12 19V5M6 11l6-6 6 6'

const NOT_REACHED = 'Could not reach the assistant. Check that the app is running on your laptop.'

export function Assistant() {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]'),
  )
  const [draft, setDraft] = useState('')
  const [thinking, setThinking] = useState(false)
  const [notice, setNotice] = useState('')
  const recorder = useRecorder()
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [messages, thinking])

  async function ask(request: () => Promise<void>) {
    setNotice('')
    setThinking(true)
    try {
      await request()
    } catch (failure) {
      setNotice(failure instanceof ApiError && failure.detail ? failure.detail : NOT_REACHED)
    } finally {
      setThinking(false)
    }
  }

  function sendText(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || thinking) return
    const history: ChatMessage[] = [...messages, { role: 'user', content: text }]
    setMessages(history)
    setDraft('')
    ask(async () => {
      const { reply } = await api.chat(history)
      setMessages([...history, { role: 'assistant', content: reply }])
    })
  }

  async function toggleRecording() {
    if (!recorder.recording) {
      setNotice('')
      try {
        await recorder.start()
      } catch {
        setNotice('The microphone is not available. Allow it in your browser, or type instead.')
      }
      return
    }
    const audio = await recorder.stop()
    ask(async () => {
      const { transcript, reply } = await api.chatByVoice(audio, messages)
      if (!transcript) return setNotice(reply)
      setMessages([...messages, { role: 'user', content: transcript }, { role: 'assistant', content: reply }])
    })
  }

  const time = `${Math.floor(recorder.seconds / 60)}:${String(recorder.seconds % 60).padStart(2, '0')}`

  return (
    <>
      <div className="title-bar">
        <h1>Assistant</h1>
        {messages.length > 0 && (
          <button className="small" onClick={() => setMessages([])}>
            New conversation
          </button>
        )}
      </div>

      {messages.length === 0 && (
        <p className="muted">
          Ask about birthdays or add new ones, by typing or with the microphone. For example: “When is Ana's
          birthday?” or “Add João, 3 May 1990, family.”
        </p>
      )}

      <ol className="chat" aria-label="Conversation">
        {messages.map((message, index) => (
          <li key={index} className={message.role}>
            {message.content}
          </li>
        ))}
        {thinking && <li className="assistant thinking">Thinking…</li>}
      </ol>

      <div ref={end} />

      <div className="composer">
        {recorder.recording && (
          <p role="status" className="recording">
            Recording {time}. Tap the square to send.
          </p>
        )}
        {notice && <p role="alert">{notice}</p>}
        <form onSubmit={sendText}>
          <input
            aria-label="Message"
            placeholder="Type a message"
            autoComplete="off"
            value={draft}
            disabled={recorder.recording}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button
            type="button"
            className={recorder.recording ? 'round recording' : 'round'}
            aria-label={recorder.recording ? 'Stop and send recording' : 'Record a message'}
            disabled={thinking}
            onClick={toggleRecording}
          >
            <Icon d={recorder.recording ? STOP : MIC} />
          </button>
          <button className="round primary" aria-label="Send" disabled={thinking || !draft.trim()}>
            <Icon d={SEND} />
          </button>
        </form>
      </div>
    </>
  )
}
