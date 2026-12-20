import { useState } from 'react'
import { BookOpen, ClipboardList, Copy, FileText, Pencil, Trash2 } from 'lucide-react'
import { Input, NameInput } from '@/components/ui/input'
import { Menu, MenuItem } from '@/components/ui/surfaces'
import { DatePicker } from './DatePicker'
import {
  formatGradeInputForDisplay,
  getGradeInputError,
  hasAssignmentData,
  parseGradeInput,
  sanitizeGradeInput,
  sanitizeNumberInput,
  type GradeRow as Row,
} from './types'

export function isGraded(row: Row) {
  return parseGradeInput(row.grade) !== null && parseFloat(row.weight) > 0
}

export function GradeRow({
  row,
  onChange,
  onRemove,
  onCopy,
}: {
  row: Row
  onChange: (next: Row) => void
  onRemove: () => void
  onCopy: () => void
}) {
  const [editing, setEditing] = useState<keyof Row | null>(null)
  const error = getGradeInputError(row.grade)
  const name = row.assignment.trim() || 'Untitled assignment'
  const complete = isGraded(row)
  const Icon = /exam|quiz|test|midterm/i.test(name)
    ? ClipboardList
    : /practice|reading|homework/i.test(name)
      ? BookOpen
      : FileText
  return (
    <div role="row" className="data-row assignment-grid" data-row={row.id}>
      <div role="cell" className="assignment-name">
        <Icon aria-hidden="true" />
        <NameInput
          aria-label="Assignment"
          placeholder="Assignment name"
          className="font-medium"
          value={row.assignment}
          onChange={(e) => onChange({ ...row, assignment: e.target.value })}
        />
      </div>
      <div role="cell" className="assignment-date">
        <DatePicker
          value={row.date}
          onChange={(date) => onChange({ ...row, date })}
          placeholder="Add date"
        />
      </div>
      {(['weight', 'grade'] as const).map((field) => {
        const grade = field === 'grade'
        const raw = row[field]
        const displayed = grade
          ? formatGradeInputForDisplay(raw)
          : raw && raw.replace(/%$/, '') + '%'
        const label = grade ? 'Grade' : 'Weight'
        return (
          <div role="cell" key={field} className={'assignment-' + field}>
            <label>
              <span className="mobile-label">{label}</span>
              <span className="score-input">
                <Input
                  aria-label={label + ' for ' + name}
                  aria-invalid={grade && !!error}
                  aria-description={
                    grade
                      ? error || 'Enter a percentage, points like 17/20, or a letter grade'
                      : 'Percentage of the course grade'
                  }
                  className="inline-input text-center"
                  placeholder={grade ? undefined : '%'}
                  inputMode={grade ? 'text' : 'decimal'}
                  value={raw}
                  onFocus={(e) => {
                    setEditing(field)
                    e.target.select()
                  }}
                  onBlur={() => setEditing(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  onChange={(e) =>
                    onChange({
                      ...row,
                      [field]: grade
                        ? sanitizeGradeInput(e.target.value)
                        : sanitizeNumberInput(e.target.value),
                    })
                  }
                />
                {grade && !raw && (
                  <Pencil
                    aria-hidden="true"
                    className="pointer-events-none absolute size-3.5 justify-self-center text-faint"
                  />
                )}
                {!!raw && <span aria-hidden="true">{grade && error ? raw : displayed}</span>}
              </span>
            </label>
          </div>
        )
      })}
      <div role="cell" className="assignment-status">
        {hasAssignmentData(row) && (
          <span className={complete ? 'badge positive' : 'badge pending'}>
            {complete ? 'Graded' : error ? 'Invalid' : row.grade ? 'No weight' : 'Pending'}
          </span>
        )}
      </div>
      <div role="cell" className="assignment-actions">
        <Menu label={'Actions for ' + name}>
          <MenuItem onSelect={onCopy}>
            <Copy />
            Duplicate
          </MenuItem>
          <MenuItem onSelect={onRemove} danger>
            <Trash2 />
            Delete assignment
          </MenuItem>
        </Menu>
      </div>
      {error && editing !== 'grade' && (
        <div role="cell" className="col-span-full text-sm text-destructive">
          {error}
        </div>
      )}
    </div>
  )
}
