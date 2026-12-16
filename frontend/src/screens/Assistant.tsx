import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, ApiError, type ChatHistory, type ChatMessage } from '../api'
import { ConfirmDialog } from '../ConfirmDialog'
import { Icon } from '../Icon'
import { LOCALE } from '../dates'
import { LoadFailed } from '../LoadFailed'
import { useLoad } from '../useLoad'
import { useRecorder } from '../useRecorder'

const MIC = 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0M12 18v3'
const STOP = 'M7 7h10v10H7z'
const SEND = 'M12 19V5M6 11l6-6 6 6'

const NOT_REACHED = 'Could not reach the assistant. Check your connection, then try again.'

/** "Today", "Yesterday" or "Mon 14 Dec", for the dividers between days. */
function dayName(time: string) {
  const day = new Date(time).toDateString()
  const today = new Date()
  if (day === today.toDateString()) return 'Today'
  if (day === new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).toDateString()) return 'Yesterday'
  return new Date(time).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
}

/** The history, with a divider for each new day and where the current conversation starts. */
function Conversation({ history, pending, thinking }: { history: ChatHistory; pending: string; thinking: boolean }) {
  const started = history.conversation_started_at && new Date(history.conversation_started_at)
  const items = []
  let previous: ChatMessage | undefined
  let dividerShown = false

  for (const message of history.messages) {
    const at = new Date(message.created_at)
    if (!previous || at.toDateString() !== new Date(previous.created_at).toDateString()) {
      items.push(<li key={`day-${message.id}`} role="separator" className="divider">{dayName(message.created_at)}</li>)
    }
    // Only between a message from before "New conversation" and one from after it.
    if (started && !dividerShown && previous && new Date(previous.created_at) < started && at >= started) {
      items.push(<li key="new" role="separator" className="divider">New conversation</li>)
      dividerShown = true
    }
    items.push(<li key={message.id} className={message.role}>{message.content}</li>)
    previous = message
  }
  if (started && !dividerShown && previous && new Date(previous.created_at) < started) {
    items.push(<li key="new" role="separator" className="divider">New conversation</li>)
  }
  if (pending) items.push(<li key="pending" className="user">{pending}</li>)
  if (thinking) items.push(<li key="thinking" className="assistant thinking">Thinking…</li>)

  return (
    <ol className="chat" aria-label="Conversation">
      {items}
    </ol>
  )
}

export function Assistant() {
  const [history, setHistory] = useState<ChatHistory>()
  const [loadFailed, setLoadFailed] = useState(false)
  const { data: settings } = useLoad(api.settings)
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState('')
  const [thinking, setThinking] = useState(false)
  const [notice, setNotice] = useState('')
  const [confirmingClear, setConfirmingClear] = useState(false)
  const recorder = useRecorder()
  const end = useRef<HTMLDivElement>(null)

  const refresh = useCallback(() => api.chatHistory().then(setHistory, () => setLoadFailed(true)), [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [history, pending, thinking])

  if (loadFailed) return <LoadFailed />
  if (!history) return null

  async function ask(request: () => Promise<unknown>) {
    setNotice('')
    setThinking(true)
    try {
      await request()
    } catch (failure) {
      setNotice(failure instanceof ApiError && failure.detail ? failure.detail : NOT_REACHED)
    } finally {
      await refresh()
      setPending('')
      setThinking(false)
    }
  }

  function sendText(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || thinking) return
    setPending(text)
    setDraft('')
    ask(() => api.chat(text))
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
      const { transcript, reply } = await api.chatByVoice(audio)
      if (!transcript) setNotice(reply)
    })
  }

  const started = history.conversation_started_at
  const inConversation = history.messages.some((message) => !started || message.created_at >= started)
  const time = `${Math.floor(recorder.seconds / 60)}:${String(recorder.seconds % 60).padStart(2, '0')}`

  return (
    <>
      <div className="title-bar">
        <h1>Assistant</h1>
        {history.messages.length > 0 && (
          <div className="title-actions">
            {inConversation && (
              <button className="small" onClick={() => api.newConversation().then(refresh)}>
                New conversation
              </button>
            )}
            <button className="small" onClick={() => setConfirmingClear(true)}>
              Clear history
            </button>
          </div>
        )}
      </div>

      {settings && (
        <p className="muted">
          Messages are kept for {settings.chat_history_days} {settings.chat_history_days === 1 ? 'day' : 'days'}.{' '}
          <Link className="inline-link" to="/settings">
            Change
          </Link>
        </p>
      )}

      {history.messages.length === 0 && !pending && (
        <p className="muted">
          Ask about birthdays or add new ones, by typing or with the microphone. For example: “When is Ana's
          birthday?” or “Add João, 3 May 1990, family.”
        </p>
      )}

      <Conversation history={history} pending={pending} thinking={thinking} />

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

      {confirmingClear && (
        <ConfirmDialog
          title="Clear history?"
          action="Clear"
          onConfirm={() => api.clearHistory().then(refresh)}
          onClose={() => setConfirmingClear(false)}
        >
          <p>This deletes all messages with the assistant. Birthdays are not affected.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
