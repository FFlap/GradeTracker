import type { ReactElement } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'

export const HintProvider = Tooltip.Provider

export function Hint({
  children,
  label,
  side = 'top',
}: {
  children: ReactElement
  label: string
  side?: 'right' | 'top' | 'bottom'
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side={side} sideOffset={6} collisionPadding={8} className="hint">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
