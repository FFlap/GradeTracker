import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Editor } from '@/components/ui/surfaces'

type ScaleValue = { letter: string; value: number }
export function ScaleEditor({
  title,
  values,
  defaults,
  onClose,
  onSave,
  gpa,
}: {
  title: string
  values: ScaleValue[]
  defaults: ScaleValue[]
  onClose: () => void
  onSave: (scale: ScaleValue[]) => Promise<unknown> | void
  gpa?: boolean
}) {
  const [draft, setDraft] = useState(values.map((v) => String(v.value)))
  return (
    <Editor
      title={title}
      submit="Save scale"
      onClose={onClose}
      onSave={() => onSave(values.map(({ letter }, i) => ({ letter, value: Number(draft[i]) })))}
      action={
        <Button
          variant="link"
          size="sm"
          className="px-0"
          onClick={() => setDraft(defaults.map((v) => String(v.value)))}
        >
          Use default
        </Button>
      }
    >
      <p className="meta">
        {gpa
          ? 'Grade points per credit, from 0 to 5.'
          : 'Minimum percentage for each letter grade, in descending order.'}
      </p>
      <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-3">
        {values.map(({ letter }, i) => (
          <label key={letter} className="flex items-center gap-2 font-medium">
            <span className="w-7 shrink-0">{letter}</span>
            <Input
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              disabled={!gpa && letter === 'F'}
              max={gpa ? 5 : i === 0 ? 100 : draft[i - 1]}
              value={draft[i]}
              onChange={(e) => setDraft(draft.map((v, j) => (j === i ? e.target.value : v)))}
            />
          </label>
        ))}
      </div>
    </Editor>
  )
}
