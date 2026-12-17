import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { Hint } from './hint'

const buttonVariants = cva('btn', {
  variants: {
    variant: {
      default: 'btn-primary',
      outline: 'btn-outline',
      secondary: 'btn-secondary',
      ghost: 'btn-ghost',
      destructive: 'btn-destructive',
      link: 'btn-link',
    },
    size: {
      default: 'min-h-control px-3 py-1.5',
      sm: 'min-h-compact px-2.5 py-1',
      icon: 'size-control',
      'icon-sm': 'size-compact',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})

export function Button({
  className,
  variant,
  size,
  asChild,
  type,
  title,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button'
  const button = (
    <Comp
      data-slot="button"
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
  return title ? <Hint label={title}>{button}</Hint> : button
}
