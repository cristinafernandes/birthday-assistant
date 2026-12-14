import { useState } from 'react'
import { HexColorInput, HexColorPicker } from 'react-colorful'
import { api, ApiError, type Label, type SavedColor } from './api'

// Names for the colours the app starts with; colours the user adds are described by their code.
const NAMES: Record<string, string> = {
  '#de8468': 'terracotta',
  '#b98aa9': 'mauve',
  '#ecc86e': 'honey',
  '#93be86': 'sage',
  '#5eab9d': 'eucalyptus',
  '#a9d3e6': 'sky',
  '#7896d2': 'dusty blue',
  '#d2b8ea': 'lavender',
  '#f0b3c2': 'rose',
  '#d9cbbd': 'taupe',
}

const colorName = (hex: string) => NAMES[hex] ?? `colour ${hex}`

const DARK_TEXT = '#12241d'

/** Text that stays readable on these colours: dark on light ones, white on dark ones, outlined on a mix. */
export function textOn(colors: string[]) {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((start) => {
      const channel = parseInt(hex.slice(start, start + 2), 16) / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const isLight = colors.map((color) => luminance(color) > 0.18)
  if (isLight.every(Boolean)) return { color: DARK_TEXT }
  if (!isLight.some(Boolean)) return { color: '#ffffff' }
  return { color: '#ffffff', textShadow: `0 0 2px ${DARK_TEXT}, 0 0 4px ${DARK_TEXT}` }
}

/** A coloured dot followed by the label's name. */
export function LabelTag({ label }: { label: Label }) {
  return (
    <span className="tag">
      <span className="dot" style={{ background: label.color }} />
      {label.name}
    </span>
  )
}

/** Lets the user choose one label. Starts on the last one (Other) if none is selected. */
export function LabelPicker({ labels, selected }: { labels: Label[]; selected?: number }) {
  return (
    <fieldset>
      <legend>Label</legend>
      <div className="chips">
        {labels.map((label) => (
          <label key={label.id} className="chip">
            <input
              type="radio"
              name="label"
              value={label.id}
              defaultChecked={label.id === (selected ?? labels.at(-1)?.id)}
            />
            <LabelTag label={label} />
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface ColorPickerProps {
  legend: string
  value?: string
  colors: SavedColor[] // the user's saved colours
  taken: string[] // colours other labels use
  onChange: (color: string) => void
  onColorsChange: () => void
}

/** The saved colours no other label uses, plus the current one. Colours can be added and removed. */
export function ColorPicker({ legend, value, colors, taken, onChange, onColorsChange }: ColorPickerProps) {
  const [adding, setAdding] = useState(false)
  const [newColor, setNewColor] = useState('#7a5cff')
  const [error, setError] = useState('')

  const free = colors.filter((color) => !taken.includes(color.hex))
  const shown: { hex: string; id?: number }[] =
    value && !free.some((color) => color.hex === value) ? [{ hex: value }, ...free] : free

  async function change(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
      onColorsChange()
      return true
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 409
          ? failure.detail
          : 'Could not save. Check that the app is running on your laptop, then try again.',
      )
      return false
    }
  }

  async function add() {
    if (await change(() => api.addColor(newColor))) setAdding(false)
  }

  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="swatches">
        {shown.map(({ hex, id }) => (
          <span key={hex} className="swatch">
            <input
              type="radio"
              name={legend}
              aria-label={colorName(hex)}
              title={colorName(hex)}
              checked={hex === value}
              onChange={() => onChange(hex)}
              style={{ background: hex }}
            />
            {id !== undefined && (
              <button
                type="button"
                className="remove-colour"
                aria-label={`Remove ${colorName(hex)} from your colours`}
                onClick={() => change(() => api.removeColor(id))}
              >
                ×
              </button>
            )}
          </span>
        ))}
        <button
          type="button"
          className="add-colour"
          aria-label="Add a colour"
          aria-expanded={adding}
          onClick={() => setAdding(!adding)}
        >
          +
        </button>
      </div>
      {free.length === 0 && !adding && <p className="muted">No free colours left. Tap + to add one.</p>}
      {adding && (
        <div className="colour-adder" role="group" aria-label="New colour">
          <HexColorPicker color={newColor} onChange={setNewColor} />
          <div className="colour-adder-row">
            <span className="colour-preview" style={{ background: newColor }} />
            <label className="colour-code">
              <span>#</span>
              <HexColorInput color={newColor} onChange={setNewColor} aria-label="Colour code" />
            </label>
          </div>
          <div className="colour-adder-row">
            <button type="button" className="primary" onClick={add}>
              Add colour
            </button>
            <button type="button" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  )
}
