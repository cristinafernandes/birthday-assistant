import { useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router'
import { isLoggedIn } from './api'
import { Icon } from './Icon'
import { Assistant } from './screens/Assistant'
import { Calendar } from './screens/Calendar'
import { EditPerson } from './screens/EditPerson'
import { Labels } from './screens/Labels'
import { Listen } from './screens/Listen'
import { NewPerson } from './screens/NewPerson'
import { Passcode } from './screens/Passcode'
import { People } from './screens/People'
import { Settings } from './screens/Settings'
import { Upcoming } from './screens/Upcoming'

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isLoggedIn)

  if (!loggedIn) return <Passcode onSuccess={() => setLoggedIn(true)} />

  return (
    <BrowserRouter>
      <nav aria-label="Main">
        <NavLink to="/" end>
          <Icon d="M4 10h16v4H4zM6 14v6h12v-6M12 10v10M12 10c-1-3-5-5-6-2.5S9 10 12 10Zm0 0c1-3 5-5 6-2.5S15 10 12 10Z" />
          Upcoming
        </NavLink>
        <NavLink to="/calendar">
          <Icon d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M8 3v4M16 3v4" />
          Calendar
        </NavLink>
        <NavLink to="/assistant">
          <Icon d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 10h8M8 13h5" />
          Assistant
        </NavLink>
        <NavLink to="/people" end>
          <Icon d="M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.8.7 3 2.4 3.5 5.2" />
          People
        </NavLink>
        <NavLink className="add" to="/people/new" aria-label="Add birthday">
          <Icon d="M12 5v14M5 12h14" />
        </NavLink>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Upcoming />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/listen" element={<Listen />} />
          <Route path="/labels" element={<Labels />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/people" element={<People />} />
          <Route path="/people/new" element={<NewPerson />} />
          <Route path="/people/:id" element={<EditPerson />} />
        </Routes>
      </main>
    </BrowserRouter>
  )
}
