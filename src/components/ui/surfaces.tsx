import { createContext, useContext, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { MoreHorizontal, X } from 'lucide-react'
import { Button } from './button'

const InsideModal = createContext(false)

// A closing popup must not pull focus out of the next menu or editor.
function restoreFocus(event: Event) {
  const current = document.querySelector('.modal[data-state=open],.popup[data-state=open]')
  if (current && current !== event.currentTarget) event.preventDefault()
}

export function Modal({
  title,
  children,
  onClose,
  busy,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  busy?: boolean
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          className="modal"
          aria-describedby={undefined}
          onCloseAutoFocus={restoreFocus}
          onOpenAutoFocus={(event) => {
            const input = (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>(
              'form input',
            )
            if (input) {
              event.preventDefault()
              input.select()
            }
          }}
        >
          <div className="between mb-5">
            <Dialog.Title className="flex-1 text-xl">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close" disabled={busy}>
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <InsideModal.Provider value>{children}</InsideModal.Provider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Editor({
  title,
  submit = 'Save changes',
  onClose,
  onSave,
  children,
  destructive,
  action,
}: {
  title: string
  submit?: string
  onClose: () => void
  onSave: () => Promise<unknown> | void
  children: ReactNode
  destructive?: boolean
  action?: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [validation, setValidation] = useState('')
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form
        className="stack"
        noValidate
        autoComplete="off"
        data-invalid={!!validation}
        onInput={() => setValidation('')}
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy) return
          const invalid = event.currentTarget.querySelector<HTMLInputElement>('input:invalid')
          if (invalid) {
            invalid.focus()
            setValidation(
              invalid.validity.patternMismatch
                ? 'Enter a name with at least one non-space character.'
                : invalid.validationMessage,
            )
            return
          }
          setBusy(true)
          try {
            await onSave()
            onClose()
          } catch {
            setError(true)
            setBusy(false)
          }
        }}
      >
        {children}
        {validation && (
          <p className="error" role="alert">
            {validation}
          </p>
        )}
        {error && !validation && (
          <p className="error" role="alert">
            Couldn’t save changes. Check your connection and try again.
          </p>
        )}
        <div className="cluster mt-2 justify-end">
          {action && <div className="mr-auto">{action}</div>}
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button variant={destructive ? 'destructive' : 'default'} disabled={busy} type="submit">
            {busy ? 'Working…' : error ? 'Try again' : submit}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function Menu({
  label,
  children,
  trigger,
  align = 'end',
}: {
  label: string
  children: ReactNode
  trigger?: ReactNode
  align?: 'start' | 'end'
}) {
  // A menu inside a modal needs its own focus scope while its portal is open.
  const insideModal = useContext(InsideModal)
  return (
    <Dropdown.Root modal={insideModal}>
      <Dropdown.Trigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon-sm" aria-label={label} title={label}>
            <MoreHorizontal className="size-4" />
          </Button>
        )}
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          sideOffset={5}
          collisionPadding={10}
          align={align}
          className="popup"
          onCloseAutoFocus={insideModal ? undefined : restoreFocus}
          aria-label={label}
        >
          {children}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  )
}

export function MenuItem({
  children,
  onSelect,
  danger,
  asChild,
}: {
  children: ReactNode
  onSelect?: () => void
  danger?: boolean
  asChild?: boolean
}) {
  return (
    <Dropdown.Item
      asChild={asChild}
      onSelect={onSelect}
      className={danger ? 'menu-item danger' : 'menu-item'}
    >
      {children}
    </Dropdown.Item>
  )
}

export function Unavailable() {
  return <span className="font-medium tracking-normal text-muted-foreground">N/A</span>
}

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="page-heading">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
