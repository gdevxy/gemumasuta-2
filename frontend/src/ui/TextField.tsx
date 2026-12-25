import { type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes, useId } from 'react'
import { classes } from './classes'

interface FieldProps {
  label: string
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean
  hint?: ReactNode
  error?: string
  value: string
  onChange: (value: string) => void
}

const BOX =
  'w-full rounded-[min(var(--round-panel),14px)] border border-line bg-field px-4 py-3 text-[max(16px,1em)] text-ink focus:border-transparent focus:outline-3 focus:outline-offset-0 aria-invalid:border-warn'

function Field({
  id,
  label,
  hideLabel,
  hint,
  error,
  className,
  children,
}: Pick<FieldProps, 'label' | 'hideLabel' | 'hint' | 'error'> & { id: string; className?: string; children: ReactNode }) {
  return (
    <div className={classes('min-w-0', className)}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block font-semibold'}>
        {label}
      </label>
      {children}
      {(error ?? hint) && (
        <p id={`${id}-note`} className={classes('mt-1.5 text-[15px]', error ? 'text-warn' : 'text-mute')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

const describe = (id: string, { hint, error }: Pick<FieldProps, 'hint' | 'error'>) =>
  (error ?? hint) ? `${id}-note` : undefined

type TextFieldProps = FieldProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, keyof FieldProps> & { ref?: Ref<HTMLInputElement> }

export function TextField({ label, hideLabel, hint, error, value, onChange, className, ...rest }: TextFieldProps) {
  const id = useId()
  return (
    <Field {...{ id, label, hideLabel, hint, error, className }}>
      <input
        id={id}
        type="text"
        className={classes(BOX, 'min-h-12')}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(id, { hint, error })}
        {...rest}
      />
    </Field>
  )
}

type TextAreaProps = FieldProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, keyof FieldProps> & { ref?: Ref<HTMLTextAreaElement> }

/** Grows with its text. */
export function TextArea({ label, hideLabel, hint, error, value, onChange, className, rows = 3, ...rest }: TextAreaProps) {
  const id = useId()
  return (
    <Field {...{ id, label, hideLabel, hint, error, className }}>
      <div className="growing after:border after:px-4 after:py-3" data-text={value}>
        <textarea
          id={id}
          rows={rows}
          className={BOX}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe(id, { hint, error })}
          {...rest}
        />
      </div>
    </Field>
  )
}
