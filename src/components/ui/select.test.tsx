// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HintProvider } from './hint'
import { Modal } from './surfaces'
import { Select } from './select'

describe('Custom selection menu', () => {
  let host: HTMLDivElement
  let root: Root
  const select = vi.fn()
  const close = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    host = document.body.appendChild(document.createElement('div'))
    root = createRoot(host)
    select.mockClear()
    close.mockClear()
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  })

  async function open() {
    await act(async () => {
      root.render(
        <HintProvider>
          <Modal title="Edit course" onClose={close}>
            <Select
              label="Semester"
              value="spring"
              onChange={select}
              options={[
                { value: '', label: 'Unassigned' },
                { value: 'spring', label: 'Spring' },
              ]}
            />
          </Modal>
        </HintProvider>,
      )
    })
    const trigger = document.querySelector<HTMLButtonElement>('[aria-label="Semester"]')!
    await act(async () => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    return trigger
  }

  it('marks the current value and allows an explicit empty choice', async () => {
    const trigger = await open()
    expect(trigger.textContent).toBe('Spring')
    expect(document.querySelector('select')).toBeNull()
    const options = document.querySelectorAll<HTMLElement>('[role=menuitemradio]')
    expect(options[1].getAttribute('aria-checked')).toBe('true')
    await act(async () => options[0].click())
    expect(select).toHaveBeenCalledWith('')
    expect(close).not.toHaveBeenCalled()
  })

  it('dismisses only the nested menu when Escape is pressed', async () => {
    const trigger = await open()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await act(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
    })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(select).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })
})
