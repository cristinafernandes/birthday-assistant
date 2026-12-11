import { useCallback, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { LoadFailed } from '../LoadFailed'
import { PersonForm } from '../PersonForm'
import { useLoad } from '../useLoad'

export function EditPerson() {
  const id = useParams().id!
  const { data: person, failed } = useLoad(useCallback(() => api.person(id), [id]))
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const [deleteError, setDeleteError] = useState('')

  if (failed) return <LoadFailed />
  if (!person) return null

  async function remove() {
    try {
      await api.remove(person!.id)
      navigate('/')
    } catch {
      setDeleteError('Could not delete. Check that the app is running on your laptop, then try again.')
    }
  }

  return (
    <>
      <h1>Edit birthday</h1>
      <PersonForm
        person={person}
        onSave={async (changes) => {
          await api.update(person.id, changes)
          navigate('/')
        }}
      />
      <button className="danger" onClick={() => dialog.current?.showModal()}>
        Delete
      </button>
      <dialog ref={dialog} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete {person.name}?</h2>
        <p>This removes the birthday and its notes for good.</p>
        {deleteError && <p role="alert">{deleteError}</p>}
        <div className="actions">
          <button onClick={() => dialog.current?.close()}>Keep</button>
          <button className="danger" onClick={remove}>
            Delete
          </button>
        </div>
      </dialog>
    </>
  )
}
