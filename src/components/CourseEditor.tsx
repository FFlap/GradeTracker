import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useWorkspace } from '@/hooks/useWorkspace'
import {
  LETTER_GRADE_THRESHOLDS,
  type Course,
  type Semester,
  type LetterGradeThreshold,
} from './calculator/types'
import { Editor } from './ui/surfaces'
import { Input, PercentInput } from './ui/input'
import { Button } from './ui/button'
import { Select } from './ui/select'

export function CourseEditor({
  course,
  semesterId,
  initialName = '',
  initialTarget,
  initialScale,
  initialAction = 'edit',
  onClose,
  onSaved,
  onDeleted,
}: {
  initialName?: string
  initialTarget?: number
  initialScale?: LetterGradeThreshold[]
  initialAction?: 'edit' | 'delete'
  course?: Course
  semesterId?: Semester['_id']
  onClose: () => void
  onSaved?: (id: Course['_id']) => void
  onDeleted?: () => void
}) {
  const { semesters, saveCourse, removeCourse } = useWorkspace()
  const [name, setName] = useState(course?.name ?? initialName)
  const [credits, setCredits] = useState(String(course?.credits ?? 3))
  const [target, setTarget] = useState(String(course?.targetGrade ?? initialTarget ?? 80))
  const [term, setTerm] = useState<string>(course?.semesterId ?? semesterId ?? '')
  const [deleting, setDeleting] = useState(initialAction === 'delete')

  if (course && deleting)
    return (
      <Editor
        title={'Delete ' + course.name + '?'}
        submit="Delete course"
        destructive
        onClose={onClose}
        onSave={async () => {
          await removeCourse(course._id)
          onDeleted?.()
        }}
      >
        <p>This permanently deletes the course, its assignments, and all its grades.</p>
      </Editor>
    )

  return (
    <Editor
      title={course ? 'Edit course' : 'Add course'}
      submit={course ? 'Save changes' : 'Add course'}
      onClose={onClose}
      onSave={async () => {
        const id = await saveCourse(
          {
            name: name.trim(),
            credits: Number(credits),
            targetGrade: Number(target),
            semesterId: term ? (term as Semester['_id']) : undefined,
            ...(initialScale &&
            initialScale.some((entry, i) => entry.min !== LETTER_GRADE_THRESHOLDS[i].min)
              ? { letterGradeThresholds: initialScale }
              : {}),
          },
          course,
        )
        onSaved?.(id)
      }}
      action={
        course && (
          <Button
            className="danger"
            variant="ghost"
            size="icon"
            title="Delete course"
            aria-label="Delete course"
            onClick={() => setDeleting(true)}
          >
            <Trash2 />
          </Button>
        )
      }
    >
      <label className="field">
        Course name
        <Input
          required
          pattern=".*\S.*"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Introduction to Biology"
        />
      </label>
      <div className="field">
        Semester
        <Select
          label="Semester"
          value={term}
          onChange={setTerm}
          options={[
            { value: '', label: 'Unassigned' },
            ...semesters.map((s) => ({ value: s._id, label: s.name })),
          ]}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <label className="field">
          Credits
          <Input
            required
            type="number"
            min="0.01"
            step="any"
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
          />
        </label>
        <label className="field">
          Target grade
          <PercentInput
            required
            type="number"
            min="0"
            max="100"
            step="any"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
      </div>
    </Editor>
  )
}
