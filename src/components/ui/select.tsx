import { useId } from 'react'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { Check, ChevronsUpDown, Plus, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Menu, MenuItem } from './surfaces'

type Option = { value: string; label: string; disabled?: boolean }

interface SelectProps {
  label: string
  value: string
  options: Option[]
  onChange: (value: string) => void
  className?: string
  compactIcon?: LucideIcon
  createAction?: { label: string; onSelect: () => void }
}

// Reuse the action menu's positioning, keyboard handling and focus restoration.
// Radio items support the empty grade and unassigned semester as explicit choices.
export function Select({
  label,
  value,
  options,
  onChange,
  className,
  compactIcon: CompactIcon,
  createAction,
}: SelectProps) {
  const valueId = useId()
  const selected = options.find((option) => option.value === value)
  return (
    <Menu
      label={label}
      align="start"
      trigger={
        <button
          type="button"
          className={cn('control select-trigger', className)}
          aria-label={label}
          aria-describedby={valueId}
          disabled={!options.length && !createAction}
        >
          {CompactIcon && <CompactIcon aria-hidden="true" className="select-compact-icon" />}
          <span className="select-label truncate" id={valueId}>
            {selected?.label ?? 'Choose…'}
          </span>
          <ChevronsUpDown aria-hidden="true" className="icon" />
        </button>
      }
    >
      <Dropdown.RadioGroup value={value} onValueChange={onChange} aria-label={label}>
        {options.map((option) => (
          <Dropdown.RadioItem
            className="menu-item"
            value={option.value}
            key={option.value}
            disabled={option.disabled}
            textValue={option.label}
          >
            <span className="min-w-0 flex-1 wrap-anywhere">{option.label}</span>
            <Dropdown.ItemIndicator>
              <Check aria-hidden="true" />
            </Dropdown.ItemIndicator>
          </Dropdown.RadioItem>
        ))}
      </Dropdown.RadioGroup>
      {createAction && (
        <>
          <Dropdown.Separator className="my-1 border-t" />
          <MenuItem onSelect={createAction.onSelect}>
            <Plus />
            {createAction.label}
          </MenuItem>
        </>
      )}
    </Menu>
  )
}
