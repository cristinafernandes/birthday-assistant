import { useNavigate } from 'react-router'
import { api } from '../api'
import { PersonForm } from '../PersonForm'

export function NewPerson() {
  const navigate = useNavigate()

  return (
    <>
      <h1>Add birthday</h1>
      <PersonForm
        onSave={async (person) => {
          await api.add(person)
          navigate('/')
        }}
      />
    </>
  )
}
