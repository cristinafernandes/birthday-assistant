export interface PersonInput {
  name: string
  birth_day: number
  birth_month: number
  birth_year: number | null
  notes: string | null
  reminder_enabled: boolean
  reminder_days_before: number
}

export interface Person extends PersonInput {
  id: number
}

export interface UpcomingPerson extends Person {
  next_birthday: string
  days_until: number
  turning: number | null
}

const PASSCODE_KEY = 'passcode'

export const isLoggedIn = () => localStorage.getItem(PASSCODE_KEY) !== null

function send(method: string, path: string, passcode: string, body?: unknown) {
  return fetch(`/api${path}`, {
    method,
    headers: { Authorization: `Bearer ${passcode}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** Saves the passcode on this device if the backend accepts it. */
export async function logIn(passcode: string): Promise<boolean> {
  const response = await send('GET', '/people', passcode)
  if (response.status === 401) return false
  if (!response.ok) throw new Error(`Login failed: ${response.status}`)
  localStorage.setItem(PASSCODE_KEY, passcode)
  return true
}

async function call(method: string, path: string, body?: unknown) {
  const response = await send(method, path, localStorage.getItem(PASSCODE_KEY) ?? '', body)
  if (response.status === 401) {
    // The passcode was changed: forget it and show the passcode screen again.
    localStorage.removeItem(PASSCODE_KEY)
    location.reload()
  }
  if (!response.ok) throw new Error(`${method} ${path} failed: ${response.status}`)
  return response.status === 204 ? undefined : response.json()
}

export const api = {
  upcoming: (): Promise<UpcomingPerson[]> => call('GET', '/people/upcoming?days=366'),
  people: (): Promise<Person[]> => call('GET', '/people'),
  person: (id: string): Promise<Person> => call('GET', `/people/${id}`),
  add: (person: PersonInput): Promise<Person> => call('POST', '/people', person),
  update: (id: number, person: PersonInput): Promise<Person> => call('PATCH', `/people/${id}`, person),
  remove: (id: number): Promise<void> => call('DELETE', `/people/${id}`),
}
