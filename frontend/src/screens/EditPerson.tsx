import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { ConfirmDialog } from '../ConfirmDialog'
import { LoadFailed } from '../LoadFailed'
import { PersonForm } from '../PersonForm'
import { useLoad } from '../useLoad'

export function EditPerson() {
  const id = useParams().id!
  const { data, failed } = useLoad(useCallback(() => Promise.all([api.person(id), api.labels()]), [id]))
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  if (failed) return <LoadFailed />
  if (!data) return null

  const [person, labels] = data

  async function remove() {
    try {
      await api.remove(person.id)
      navigate('/')
    } catch {
      setDeleteError('Could not delete. Check your connection, then try again.')
    }
  }

  return (
    <>
      <div className="title-bar">
        <h1>Edit birthday</h1>
        <button className="small danger" onClick={() => setConfirming(true)}>
          Delete
        </button>
      </div>
      {deleteError && <p role="alert">{deleteError}</p>}
      <PersonForm
        person={person}
        labels={labels}
        onSave={async (changes) => {
          await api.update(person.id, changes)
          navigate('/')
        }}
      />
      {confirming && (
        <ConfirmDialog
          title={`Delete ${person.name}?`}
          action="Delete"
          onConfirm={remove}
          onClose={() => setConfirming(false)}
        >
          <p>This removes the birthday and its notes for good.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
