import { useNavigate } from 'react-router'
import { api } from '../api'
import { LoadFailed } from '../LoadFailed'
import { PersonForm } from '../PersonForm'
import { useLoad } from '../useLoad'

export function NewPerson() {
  const { data: labels, failed } = useLoad(api.labels)
  const navigate = useNavigate()

  if (failed) return <LoadFailed />
  if (!labels) return null

  return (
    <>
      <h1>Add birthday</h1>
      <PersonForm
        labels={labels}
        onSave={async (person) => {
          await api.add(person)
          navigate('/')
        }}
      />
    </>
  )
}
