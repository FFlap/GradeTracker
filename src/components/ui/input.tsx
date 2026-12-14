import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input data-slot="input" className={cn('control', className)} {...props} />
}

export function PercentInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <span className={cn('relative inline-flex items-center', className)}>
      <Input inputMode="decimal" className="pr-7" {...props} />
      <span className="pointer-events-none absolute right-3 text-muted-foreground">%</span>
    </span>
  )
}

export function NameInput({ className, value, onChange, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      rows={1}
      className={cn('control inline-input name-input', className)}
      value={value}
      onChange={onChange}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
      {...props}
    />
  )
}
