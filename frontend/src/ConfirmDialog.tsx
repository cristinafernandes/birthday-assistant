import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  action: string // what the confirming button says, such as "Delete"
  children: ReactNode
  onConfirm: () => void
  onClose: () => void
  alternative?: { text: string; onClick: () => void }
}

/** Asks for confirmation. Shown for as long as it is rendered. */
export function ConfirmDialog({ title, action, children, onConfirm, onClose, alternative }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => dialog.current!.showModal(), [])

  function finish(next?: () => void) {
    dialog.current!.close() // calls onClose
    next?.()
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>{title}</h2>
      {children}
      <div className="actions">
        <button type="button" onClick={() => finish()}>
          Keep
        </button>
        {alternative && (
          <button type="button" onClick={() => finish(alternative.onClick)}>
            {alternative.text}
          </button>
        )}
        <button type="button" className="danger" onClick={() => finish(onConfirm)}>
          {action}
        </button>
      </div>
    </dialog>
  )
}
