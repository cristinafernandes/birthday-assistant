import { useCallback, useRef, useState, type FormEvent } from 'react'
import { api, ApiError, type LabelWithCount, type SavedColor } from '../api'
import { ConfirmDialog } from '../ConfirmDialog'
import { Icon } from '../Icon'
import { ColorPicker, LabelTag } from '../labels'
import { LoadFailed } from '../LoadFailed'
import { useLoad } from '../useLoad'

const peopleCount = (count: number) => (count === 1 ? '1 person' : `${count} people`)

const errorText = (failure: unknown) =>
 // 409 means the name or colour is taken, and the backend says which.
  failure instanceof ApiError && failure.status === 409
    ? failure.detail
    : 'Could not save. Check that the app is running on your laptop, then try again.'

interface LabelRowProps {
  label: LabelWithCount
  colors: SavedColor[]
  taken: string[]
  onChange: () => void
}

function LabelRow({ label, colors, taken, onChange }: LabelRowProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(label.name)
  const [confirming, setConfirming] = useState<'rename' | 'remove'>()
  const [error, setError] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  const newName = name.trim()

  async function save(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
      onChange()
    } catch (failure) {
      setError(errorText(failure))
    }
  }

  const rename = () => save(() => api.updateLabel(label.id, { name: newName }))
  const remove = () => save(() => api.removeLabel(label.id))

  // Only warn when the change affects people who have this label.
  function askToRename(event: FormEvent) {
    event.preventDefault()
    if (!newName) setError('Enter a name.')
    else if (newName === label.name) setError('')
    else if (label.people > 0) setConfirming('rename')
    else rename()
  }

  function askToRemove() {
    if (label.people > 0) setConfirming('remove')
    else remove()
  }

  return (
    <li>
      <button className="row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="row-main row-name">
          <LabelTag label={label} />
        </span>
        <span className="muted">{peopleCount(label.people)}</span>
      </button>
      {open && (
        <div className="label-editor">
          {label.name === 'Other' ? (
            <p className="muted">Other is where people go when their label is removed, so it always stays.</p>
          ) : (
            <form className="rename" onSubmit={askToRename}>
              <input
                ref={nameInput}
                aria-label={`New name for ${label.name}`}
                maxLength={30}
                autoComplete="off"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <button>Rename</button>
            </form>
          )}
          <ColorPicker
            legend={`Colour for ${label.name}`}
            value={label.color}
            colors={colors}
            taken={taken}
            onColorsChange={onChange}
            onChange={(color) => save(() => api.updateLabel(label.id, { color }))}
          />
          {error && <p role="alert">{error}</p>}
          {label.name !== 'Other' && (
            <button className="danger" onClick={askToRemove}>
              Remove
            </button>
          )}
        </div>
      )}
      {confirming === 'rename' && (
        <ConfirmDialog
          title={`Rename ${label.name} to ${newName}?`}
          action="Rename"
          onConfirm={rename}
          onClose={() => setConfirming(undefined)}
        >
          <p>
            {peopleCount(label.people)} labelled {label.name} will now be under {newName}.
          </p>
        </ConfirmDialog>
      )}
      {confirming === 'remove' && (
        <ConfirmDialog
          title={`Remove ${label.name}?`}
          action="Remove"
          onConfirm={remove}
          onClose={() => setConfirming(undefined)}
          alternative={{ text: 'Rename instead', onClick: () => nameInput.current?.focus() }}
        >
          <p>
            Are you sure you want to remove this label? {peopleCount(label.people)} will be relabelled as
            "Other" if you proceed.
          </p>
        </ConfirmDialog>
      )}
    </li>
  )
}

interface NewLabelProps {
  colors: SavedColor[]
  taken: string[]
  onCreated: () => void
  onColorsChange: () => void
  onCancel: () => void
}

function NewLabel({ colors, taken, onCreated, onColorsChange, onCancel }: NewLabelProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>()
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Enter a name.')
    if (!color) return setError('Choose a colour.')
    setError('')
    try {
      await api.addLabel({ name, color })
      onCreated()
    } catch (failure) {
      setError(errorText(failure))
    }
  }

  return (
    <form className="new-label" onSubmit={submit}>
      <h2>New label</h2>
      <label>
        Label name
        <input autoFocus maxLength={30} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <ColorPicker
        legend="Colour"
        value={color}
        colors={colors}
        taken={taken}
        onChange={setColor}
        onColorsChange={onColorsChange}
      />
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary">Save label</button>
      </div>
    </form>
  )
}

export function Labels() {
  const { data, failed, reload } = useLoad(useCallback(() => Promise.all([api.labels(), api.colors()]), []))
  const [creating, setCreating] = useState(false)

  if (failed) return <LoadFailed />
  if (!data) return null

  const [labels, colors] = data

  return (
    <>
      <div className="title-bar">
        <h1>Labels</h1>
        {!creating && (
          <button className="bell" onClick={() => setCreating(true)}>
            <Icon d="M12 5v14M5 12h14" />
            Create label
          </button>
        )}
      </div>
      {creating && (
        <NewLabel
          colors={colors}
          taken={labels.map((label) => label.color)}
          onCreated={() => {
            setCreating(false)
            reload()
          }}
          onColorsChange={reload}
          onCancel={() => setCreating(false)}
        />
      )}
      <h2>Your labels</h2>
      <p className="muted">Tap a label to rename, recolour or remove it.</p>
      <ul className="rows" aria-label="Labels">
        {labels.map((label) => (
          <LabelRow
            key={label.id}
            label={label}
            colors={colors}
            taken={labels.filter((other) => other !== label).map((other) => other.color)}
            onChange={reload}
          />
        ))}
      </ul>
    </>
  )
}
