import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useWorkspace } from '@/hooks/useWorkspace'
import type { Semester } from './calculator/types'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Select } from './ui/select'
import { Editor } from './ui/surfaces'

export function TermEditor({
  semester,
  onClose,
  onSaved,
}: {
  semester?: Semester
  onClose: () => void
  onSaved?: (id: Semester['_id']) => void
}) {
  const { saveTerm, removeTerm, semesters, courses } = useWorkspace()
  const [name, setName] = useState(semester?.name ?? '')
  const [status, setStatus] = useState<Semester['status']>(semester?.status ?? 'in_progress')
  const [deleting, setDeleting] = useState(false)
  const current = semesters.find((s) => s.isCurrent && s._id !== semester?._id)
  if (semester && deleting) {
    const count = courses.filter((c) => c.semesterId === semester._id).length
    return (
      <Editor
        destructive
        title={'Delete ' + semester.name + '?'}
        submit="Delete semester"
        onClose={onClose}
        onSave={() => removeTerm(semester._id)}
      >
        <p>
          This permanently deletes the semester
          {count
            ? ', its ' +
              count +
              ' ' +
              (count === 1 ? 'course' : 'courses') +
              ', and all their grades'
            : ''}
          .
        </p>
      </Editor>
    )
  }
  return (
    <Editor
      title={semester ? 'Edit semester' : 'Add semester'}
      submit={semester ? 'Save changes' : 'Add semester'}
      onSave={async () => {
        const id = await saveTerm({ name: name.trim(), status }, semester)
        onSaved?.(id)
      }}
      onClose={onClose}
      action={
        semester && (
          <Button
            variant="ghost"
            className="danger"
            size="icon"
            aria-label="Delete semester"
            title="Delete semester"
            onClick={() => setDeleting(true)}
          >
            <Trash2 />
          </Button>
        )
      }
    >
      <label className="field">
        Semester name
        <Input
          required
          pattern=".*\S.*"
          placeholder="e.g. Fall 2026"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="field">
        Status
        <Select
          label="Status"
          value={status}
          onChange={(value) => setStatus(value as Semester['status'])}
          options={[
            { value: 'in_progress', label: 'In progress' },
            { value: 'completed', label: 'Completed' },
          ]}
        />
      </div>
      {status === 'in_progress' && current && (
        <p className="meta">This will mark {current.name} as completed.</p>
      )}
    </Editor>
  )
}
