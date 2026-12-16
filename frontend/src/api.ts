export interface LabelInput {
  name: string
  color: string
}

export interface Label extends LabelInput {
  id: number
}

export interface LabelWithCount extends Label {
  people: number
}

export interface SavedColor {
  id: number
  hex: string
}

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface ChatHistory {
  messages: ChatMessage[]
  conversation_started_at: string | null
}

export interface AppSettings {
  chat_history_days: number
  reminder_time: string // "09:00"
}

export interface PersonInput {
  name: string
  birth_day: number
  birth_month: number
  birth_year: number | null
  notes: string | null
  label_id: number
  reminder_enabled: boolean
  reminder_days_before: number
}

export interface Person extends PersonInput {
  id: number
  label: Label
}

export interface UpcomingPerson extends Person {
  next_birthday: string
  days_until: number
  turning: number | null
}

const PASSCODE_KEY = 'passcode'

export const isLoggedIn = () => localStorage.getItem(PASSCODE_KEY) !== null

function send(method: string, path: string, passcode: string, body?: unknown) {
  const headers: Record<string, string> = { Authorization: `Bearer ${passcode}` }
  if (body instanceof FormData) return fetch(`/api${path}`, { method, headers, body })
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
}

/** Saves the passcode on this device if the backend accepts it. "wait" after too many wrong ones. */
export async function logIn(passcode: string): Promise<'ok' | 'wrong' | 'wait'> {
  const response = await send('GET', '/people', passcode)
  if (response.status === 401) return 'wrong'
  if (response.status === 429) return 'wait'
  if (!response.ok) throw new Error(`Login failed: ${response.status}`)
  localStorage.setItem(PASSCODE_KEY, passcode)
  return 'ok'
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`Request failed: ${status}`)
  }
}

async function call(method: string, path: string, body?: unknown) {
  const response = await send(method, path, localStorage.getItem(PASSCODE_KEY) ?? '', body)
  if (response.status === 401) {
    // The passcode was changed: forget it and show the passcode screen again.
    localStorage.removeItem(PASSCODE_KEY)
    location.reload()
  }
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({}))
    throw new ApiError(response.status, typeof detail === 'string' ? detail : '')
  }
  return response.status === 204 ? undefined : response.json()
}

export const api = {
  upcoming: (): Promise<UpcomingPerson[]> => call('GET', '/people/upcoming?days=366'),
  people: (): Promise<Person[]> => call('GET', '/people'),
  person: (id: string): Promise<Person> => call('GET', `/people/${id}`),
  add: (person: PersonInput): Promise<Person> => call('POST', '/people', person),
  update: (id: number, person: PersonInput): Promise<Person> => call('PATCH', `/people/${id}`, person),
  remove: (id: number): Promise<void> => call('DELETE', `/people/${id}`),

  labels: (): Promise<LabelWithCount[]> => call('GET', '/labels'),
  addLabel: (label: LabelInput): Promise<Label> => call('POST', '/labels', label),
  updateLabel: (id: number, changes: Partial<LabelInput>): Promise<Label> =>
    call('PATCH', `/labels/${id}`, changes),
  removeLabel: (id: number): Promise<void> => call('DELETE', `/labels/${id}`),

  chat: (message: string): Promise<{ reply: string }> => call('POST', '/chat', { message }),
  chatByVoice: (audio: Blob): Promise<{ transcript: string; reply: string }> => {
    const form = new FormData()
    form.append('audio', audio, 'message')
    return call('POST', '/chat/voice', form)
  },
  chatHistory: (): Promise<ChatHistory> => call('GET', '/chat/history'),
  newConversation: (): Promise<void> => call('POST', '/chat/new'),
  clearHistory: (): Promise<void> => call('DELETE', '/chat/history'),

  settings: (): Promise<AppSettings> => call('GET', '/settings'),
  updateSettings: (changes: Partial<AppSettings>): Promise<AppSettings> => call('PATCH', '/settings', changes),

  reminders: (): Promise<UpcomingPerson[]> => call('GET', '/reminders/today'),
  pushKey: (): Promise<{ public_key: string }> => call('GET', '/push/key'),
  subscribe: (subscription: PushSubscriptionJSON): Promise<void> => call('POST', '/push/subscriptions', subscription),
  unsubscribe: (endpoint: string): Promise<void> => call('DELETE', '/push/subscriptions', { endpoint }),

  colors: (): Promise<SavedColor[]> => call('GET', '/colors'),
  addColor: (hex: string): Promise<SavedColor> => call('POST', '/colors', { hex }),
  removeColor: (id: number): Promise<void> => call('DELETE', `/colors/${id}`),
}
