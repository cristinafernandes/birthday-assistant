import { useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router'
import { isLoggedIn } from './api'
import { Calendar } from './screens/Calendar'
import { EditPerson } from './screens/EditPerson'
import { Labels } from './screens/Labels'
import { NewPerson } from './screens/NewPerson'
import { Passcode } from './screens/Passcode'
import { People } from './screens/People'
import { Upcoming } from './screens/Upcoming'

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isLoggedIn)

  if (!loggedIn) return <Passcode onSuccess={() => setLoggedIn(true)} />

  return (
    <BrowserRouter>
      <nav aria-label="Main">
        <NavLink to="/" end>
          Upcoming
        </NavLink>
        <NavLink to="/calendar">Calendar</NavLink>
        <NavLink to="/people" end>
          People
        </NavLink>
        <NavLink className="add" to="/people/new" aria-label="Add birthday">
          +
        </NavLink>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Upcoming />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/labels" element={<Labels />} />
          <Route path="/people" element={<People />} />
          <Route path="/people/new" element={<NewPerson />} />
          <Route path="/people/:id" element={<EditPerson />} />
        </Routes>
      </main>
    </BrowserRouter>
  )
}
