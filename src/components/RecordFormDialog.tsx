import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { ModuleDefinition, ModuleField } from '../config/moduleFields'

type RecordFormDialogProps = {
  title: string
  description: string
  definition: ModuleDefinition
  initialRecord?: Record<string, unknown>
  error: string | null
  saving: boolean
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>) => void
}

function getInitialValue(field: ModuleField, value: unknown) {
  if (value === null || value === undefined) return ''
  if (field.name === 'persons_involved' && Array.isArray(value)) return value.join('\n')
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return ''
  const stringValue = String(value)
  if (field.type === 'date') return stringValue.slice(0, 10)
  if (field.type === 'datetime-local') {
    const timestamp = Date.parse(stringValue)
    if (!Number.isFinite(timestamp)) return ''
    const timezoneOffset = new Date(timestamp).getTimezoneOffset()
    return new Date(timestamp - timezoneOffset * 60_000).toISOString().slice(0, 16)
  }
  return stringValue
}

function RecordFormDialog({
  title,
  description,
  definition,
  initialRecord,
  error,
  saving,
  onClose,
  onSubmit,
}: RecordFormDialogProps) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(
    definition.fields.map((field) => [field.name, getInitialValue(field, initialRecord?.[field.name])]),
  ))
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const dialogRef = useRef<HTMLElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const onCloseRef = useRef(onClose)
  const savingRef = useRef(saving)

  useEffect(() => {
    onCloseRef.current = onClose
    savingRef.current = saving
  }, [onClose, saving])

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current
    const firstField = dialog?.querySelector<HTMLElement>('.record-form input, .record-form select, .record-form textarea')
    firstField?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!savingRef.current) onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialog) return

      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.getClientRects().length > 0)
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) {
        event.preventDefault()
        dialog.focus()
      } else if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const payload: Record<string, unknown> = {}
    const nextValidationErrors: Record<string, string> = {}
    for (const field of definition.fields) {
      const value = values[field.name]?.trim() ?? ''
      if (!value) {
        if (field.required) nextValidationErrors[field.name] = `${field.label} is required.`
        continue
      }
      if (field.name === 'persons_involved') {
        payload[field.name] = value.split(/\r?\n/).map((person) => person.trim()).filter(Boolean)
      } else if (field.type === 'number') {
        const numericValue = Number(value)
        if (!Number.isFinite(numericValue)
          || (field.min !== undefined && numericValue < field.min)
          || (field.max !== undefined && numericValue > field.max)) {
          nextValidationErrors[field.name] = field.min !== undefined && field.max !== undefined
            ? `Enter a value between ${field.min} and ${field.max}.`
            : 'Enter a valid number.'
          continue
        }
        payload[field.name] = numericValue
      } else if (field.type === 'datetime-local') {
        const timestamp = new Date(value)
        if (!Number.isFinite(timestamp.getTime())) {
          nextValidationErrors[field.name] = 'Enter a valid date and time.'
          continue
        }
        payload[field.name] = timestamp.toISOString()
      } else {
        payload[field.name] = value
      }
    }
    if (Object.keys(nextValidationErrors).length > 0) {
      setValidationErrors(nextValidationErrors)
      const firstInvalidField = formRef.current?.elements.namedItem(Object.keys(nextValidationErrors)[0])
      if (firstInvalidField instanceof HTMLElement) firstInvalidField.focus()
      return
    }
    setValidationErrors({})
    onSubmit(payload)
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => {
      if (event.currentTarget === event.target && !saving) onClose()
    }}>
      <section
        ref={dialogRef}
        className="record-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-dialog-title"
        aria-describedby="record-dialog-description"
        tabIndex={-1}
      >
        <header className="record-dialog-header">
          <div>
            <span className="dialog-eyebrow">HSE RECORD</span>
            <h2 id="record-dialog-title">{title}</h2>
            <p id="record-dialog-description">{description}</p>
          </div>
          <button type="button" className="icon-button" aria-label="Close form" onClick={onClose} disabled={saving}>
            <X size={19} />
          </button>
        </header>
        <form ref={formRef} className="record-form" onSubmit={handleSubmit}>
          <div className="record-form-grid">
            {definition.fields.map((field) => (
              <label className={`form-field ${field.type === 'textarea' ? 'form-field-wide' : ''}`} key={field.name}>
                <span>{field.label}{field.required && <span className="required-mark" aria-hidden="true"> *</span>}</span>
                {field.type === 'textarea' ? (
                  <textarea
                    id={`record-field-${field.name}`}
                    name={field.name}
                    value={values[field.name] ?? ''}
                    aria-invalid={validationErrors[field.name] ? true : undefined}
                    aria-describedby={validationErrors[field.name] ? `record-field-error-${field.name}` : undefined}
                    onChange={(event) => {
                      setValues((current) => ({ ...current, [field.name]: event.target.value }))
                      setValidationErrors((current) => {
                        const next = { ...current }
                        delete next[field.name]
                        return next
                      })
                    }}
                    required={field.required}
                    rows={3}
                  />
                ) : field.type === 'select' ? (
                  <select
                    id={`record-field-${field.name}`}
                    name={field.name}
                    value={values[field.name] ?? ''}
                    aria-invalid={validationErrors[field.name] ? true : undefined}
                    aria-describedby={validationErrors[field.name] ? `record-field-error-${field.name}` : undefined}
                    onChange={(event) => {
                      setValues((current) => ({ ...current, [field.name]: event.target.value }))
                      setValidationErrors((current) => {
                        const next = { ...current }
                        delete next[field.name]
                        return next
                      })
                    }}
                    required={field.required}
                  >
                    <option value="">Select an option</option>
                    {field.options?.map((option) => <option value={option} key={option}>{option.replaceAll('_', ' ')}</option>)}
                  </select>
                ) : (
                  <input
                    id={`record-field-${field.name}`}
                    name={field.name}
                    type={field.type}
                    value={values[field.name] ?? ''}
                    aria-invalid={validationErrors[field.name] ? true : undefined}
                    aria-describedby={validationErrors[field.name] ? `record-field-error-${field.name}` : undefined}
                    onChange={(event) => {
                      setValues((current) => ({ ...current, [field.name]: event.target.value }))
                      setValidationErrors((current) => {
                        const next = { ...current }
                        delete next[field.name]
                        return next
                      })
                    }}
                    required={field.required}
                    min={field.min}
                    max={field.max}
                    step={field.type === 'number' ? field.step ?? '1' : undefined}
                  />
                )}
                {validationErrors[field.name] && (
                  <span className="form-field-error" id={`record-field-error-${field.name}`}>
                    {validationErrors[field.name]}
                  </span>
                )}
              </label>
            ))}
          </div>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <div className="record-form-footer">
            <span>Required fields are marked with an asterisk. The server validates every submission.</span>
            <div>
              <button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className="button button-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save record'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

export default RecordFormDialog
