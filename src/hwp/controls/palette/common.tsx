import { createContext, useContext, type ComponentProps } from 'react'

export type Command = (action: string, target: HTMLButtonElement) => void
export const CommandContext = createContext<Command | null>(null)

export function Button({ action, onClick, ...props }: ComponentProps<'button'> & { action: string }) {
  const dispatch = useContext(CommandContext)
  return <button type="button" data-palette-action={action}
    onClick={onClick ?? (e => dispatch?.(action, e.currentTarget))} {...props} />
}

export function Field({ label, name, value = '', type = 'text' }: {
  label: string; name: string; value?: string | number; type?: string
}) {
  return <label className="palette-field">
    <span>{label}</span>
    {type === 'textarea' ? <textarea name={name} rows={4} defaultValue={value} />
      : <input name={name} type={type} defaultValue={value} />}
  </label>
}

export type Format = { func: string; value?: number | string }
export type Item = {
  id: string
  name: string
  label: string
  subcat?: string
  tags?: string[]
  mix?: string[]
  from_chip?: string
  slot_count?: number
  slot_names?: string[]
}

export type Block = {
  id: string
  type: string
  name: string
  color?: string
  ref?: string
  value?: string
  row: number
  col: number
  rows: number
  span: number
  actions?: Format[]
}

export type Profile = Record<string, string | number | Record<string, string | number | boolean>>
