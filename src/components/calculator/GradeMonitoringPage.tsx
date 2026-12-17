import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CalendarDays, Pencil, Plus, RotateCcw, Save, SlidersHorizontal, Trash2 } from 'lucide-react'
import { CourseEditor } from '@/components/CourseEditor'
import { TermEditor } from '@/components/TermEditor'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Editor, Menu, MenuItem, PageHeading } from '@/components/ui/surfaces'
import { useWorkspace } from '@/hooks/useWorkspace'
import { useSessionValue } from '@/hooks/useSessionValue'
import {
  groupGradesByCourseId,
  getCourseLetter,
  calculateCoursePercent,
  getSemesterFilter,
} from '@/lib/semester-helpers'
import {
  LETTER_GRADE_THRESHOLDS,
  gradeToRow,
  hasAssignmentData,
  type Course,
  type GradeRow,
} from './types'
import { GradeCalculator, type GradeSheet } from './GradeCalculator'
import { ScaleEditor } from './ScaleEditor'
import { CourseDropdown } from './CourseDropdown'

type GradebookDialog =
  | { kind: 'edit' | 'delete'; course: Course }
  | { kind: 'reset' | 'scale'; course?: Course }
  | { kind: 'new'; name: string; fromDraft: boolean }
  | { kind: 'semester' }

const scaleValues = (scale = LETTER_GRADE_THRESHOLDS) =>
  scale.map(({ letter, min }) => ({ letter, value: min }))

function blankSheet() {
  const rows: GradeRow[] = ['first', 'second', 'third'].map((id) => ({
    id,
    assignment: '',
    date: '',
    weight: '',
    grade: '',
  }))
  return { rows, targetGrade: 80, thresholds: LETTER_GRADE_THRESHOLDS }
}

// Keep the existing tab-local calculation available across course and semester switches.
function useCourseDraft(scope: string) {
  const id = 'quick.' + scope
  const [sheet, setSheet] = useSessionValue(id, blankSheet())
  const rows = sheet.rows.filter(hasAssignmentData)
  const changed =
    rows.length > 0 ||
    sheet.targetGrade !== 80 ||
    sheet.thresholds.some(({ min }, index) => min !== LETTER_GRADE_THRESHOLDS[index].min)
  const fields: Omit<GradeSheet, 'onEditScale'> = {
    id,
    name: 'Course draft',
    ...sheet,
    changeRow(row) {
      setSheet((prev) => ({
        ...prev,
        rows: prev.rows.some((r) => r.id === row.id)
          ? prev.rows.map((r) => (r.id === row.id ? row : r))
          : [...prev.rows, row],
      }))
    },
    deleteRow(rowId) {
      setSheet((prev) => ({ ...prev, rows: prev.rows.filter((row) => row.id !== rowId) }))
    },
    changeTarget(targetGrade) {
      setSheet((prev) => ({ ...prev, targetGrade }))
    },
  }
  return {
    fields,
    rows,
    changed,
    reset: () => setSheet(blankSheet()),
    setScale: (thresholds: typeof sheet.thresholds) =>
      setSheet((prev) => ({ ...prev, thresholds })),
  }
}

export function GradeMonitoringPage({ courseId }: { courseId?: string }) {
  const workspace = useWorkspace()
  const { courses, grades, scope, semesters } = workspace
  const draft = useCourseDraft(scope)
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<GradebookDialog | null>(null)
  const [last, setLast] = useSessionValue('gradebook.' + scope, { term: 'all', courseId: '' })
  const linked = courses.find((c) => c._id === courseId)
  const linkedId = linked?._id
  const linkedTerm = linked?.semesterId ?? 'none'

  // Remember courses opened from the calendar, semesters, and browser history too.
  useEffect(() => {
    if (!linkedId) return
    setLast((previous) => {
      const term = previous.term === 'all' ? 'all' : linkedTerm
      if (previous.courseId === linkedId && previous.term === term) return previous
      return { courseId: linkedId, term }
    })
  }, [linkedId, linkedTerm, setLast])

  const requestedTerm = linked && last.term !== 'all' ? linkedTerm : last.term
  const { value: term, options: termOptions } = getSemesterFilter(semesters, requestedTerm)
  const visible = courses.filter((c) => term === 'all' || (c.semesterId ?? 'none') === term)
  const showingDraft = last.courseId === 'draft'
  const selected =
    linked ??
    (showingDraft ? undefined : (visible.find((c) => c._id === last.courseId) ?? visible[0]))
  const byCourse = groupGradesByCourseId(grades)
  const switchTo = (id: Course['_id'] | null, filter = term, resume = false) => {
    setLast({ term: filter, courseId: resume ? 'draft' : (id ?? '') })
    navigate({ to: '/grade-calculator', search: { courseId: id ?? undefined }, resetScroll: false })
  }
  function filterBySemester(filter: string) {
    const keepSelection = filter === 'all' || filter === (selected?.semesterId ?? 'none')
    switchTo(keepSelection ? (selected?._id ?? null) : null, filter)
  }

  const close = () => setDialog(null)
  const addCourse = (name: string) => setDialog({ kind: 'new', name, fromDraft: !selected })
  const semesterId =
    term === 'all'
      ? semesters.find((s) => s.isCurrent)?._id
      : semesters.find((s) => s._id === term)?._id
  const editScale = () => setDialog({ kind: 'scale', course: selected })
  const sheet: Omit<GradeSheet, 'onEditScale'> = selected
    ? {
        id: selected._id,
        name: selected.name,
        rows: (byCourse.get(selected._id) ?? []).map(gradeToRow),
        targetGrade: selected.targetGrade ?? 80,
        thresholds: selected.letterGradeThresholds,
        changeRow: (row) => workspace.saveRow(selected._id, row),
        deleteRow: (id) => workspace.removeRow(selected._id, id),
        changeTarget: (grade) => workspace.setTarget(selected._id, grade),
      }
    : draft.fields
  const savingDraft = !selected && draft.changed
  const fromDraft = dialog?.kind === 'new' && dialog.fromDraft

  return (
    <div className="page" data-draft={!selected}>
      <div className="gradebook-bar">
        <div className="course-controls">
          <Select
            className="term-filter"
            compactIcon={CalendarDays}
            label="Filter by semester"
            value={term}
            onChange={filterBySemester}
            options={termOptions}
            createAction={{
              label: 'Add semester',
              onSelect: () => setDialog({ kind: 'semester' }),
            }}
          />
          <div className="course-picker">
            <CourseDropdown
              courses={visible}
              selectedCourseId={selected?._id ?? null}
              onSelectCourse={(id) => switchTo(id)}
              onAddCourse={addCourse}
              savingDraft={savingDraft}
              draftAction={
                selected
                  ? {
                      label: draft.changed ? 'Resume draft' : 'New calculation',
                      onSelect: () => switchTo(null, term, true),
                    }
                  : undefined
              }
              allowClear={false}
              placeholder={
                savingDraft ? 'Course draft' : showingDraft ? 'New calculation' : 'New course'
              }
              detail={(course) => {
                const average = calculateCoursePercent(course, byCourse)
                return average === null
                  ? 'No grades'
                  : average.toFixed(1) + '% · ' + getCourseLetter(course, average)
              }}
            />
            <Menu label={selected ? 'Manage ' + selected.name : 'Manage course draft'}>
              {selected ? (
                <MenuItem onSelect={() => setDialog({ kind: 'edit', course: selected })}>
                  <Pencil />
                  Edit course
                </MenuItem>
              ) : (
                <MenuItem onSelect={() => addCourse('')}>
                  {savingDraft ? <Save /> : <Plus />}
                  {savingDraft ? 'Save as course' : 'Add course'}
                </MenuItem>
              )}
              <MenuItem onSelect={editScale}>
                <SlidersHorizontal />
                Grade scale
              </MenuItem>
              {(selected ? byCourse.has(selected._id) : draft.changed) && (
                <MenuItem danger onSelect={() => setDialog({ kind: 'reset', course: selected })}>
                  <RotateCcw />
                  {selected ? 'Reset grades' : 'Reset draft'}
                </MenuItem>
              )}
              {selected && (
                <MenuItem danger onSelect={() => setDialog({ kind: 'delete', course: selected })}>
                  <Trash2 />
                  Delete course
                </MenuItem>
              )}
            </Menu>
          </div>
        </div>
      </div>
      <PageHeading title="Gradebook" />
      <GradeCalculator key={sheet.id} {...sheet} onEditScale={editScale} />
      {savingDraft && (
        <div className="cluster text-muted-foreground">
          Draft in this tab
          <Button variant="link" size="sm" onClick={() => addCourse('')}>
            <Save />
            Save as course
          </Button>
        </div>
      )}

      {dialog?.kind === 'semester' && (
        <TermEditor onClose={close} onSaved={(id) => switchTo(null, id)} />
      )}
      {(dialog?.kind === 'new' || dialog?.kind === 'edit' || dialog?.kind === 'delete') && (
        <CourseEditor
          course={dialog.kind === 'new' ? undefined : dialog.course}
          initialAction={dialog.kind === 'delete' ? 'delete' : 'edit'}
          initialName={dialog.kind === 'new' ? dialog.name : undefined}
          semesterId={dialog.kind === 'new' ? semesterId : undefined}
          initialTarget={fromDraft ? draft.fields.targetGrade : undefined}
          initialScale={fromDraft ? draft.fields.thresholds : undefined}
          onClose={close}
          onDeleted={() => switchTo(null)}
          onSaved={(id) => {
            if (fromDraft) {
              draft.rows.forEach((row) => workspace.saveRow(id, row))
              draft.reset()
            }
            switchTo(id)
          }}
        />
      )}
      {dialog?.kind === 'reset' && (
        <Editor
          title={dialog.course ? 'Reset ' + dialog.course.name + '?' : 'Reset draft?'}
          destructive
          submit={dialog.course ? 'Reset grades' : 'Reset draft'}
          onClose={close}
          onSave={async () => {
            if (!dialog.course) {
              draft.reset()
              if (visible.length) switchTo(null)
              return
            }
            await workspace.clearRows(dialog.course._id)
            workspace.setTarget(dialog.course._id, 80)
          }}
        >
          <p>
            {dialog.course
              ? 'All assignments and grades will be deleted. The target grade will return to 80%.'
              : 'This clears the assignments, target grade, and grade scale in this draft.'}
          </p>
        </Editor>
      )}
      {dialog?.kind === 'scale' && (
        <ScaleEditor
          title="Grade scale"
          values={scaleValues(
            dialog.course ? dialog.course.letterGradeThresholds : draft.fields.thresholds,
          )}
          defaults={scaleValues()}
          onClose={close}
          onSave={(values) => {
            const scale = values.map(({ letter, value }) => ({ letter, min: value }))
            return dialog.course
              ? workspace.saveScale(dialog.course._id, scale)
              : draft.setScale(scale)
          }}
        />
      )}
    </div>
  )
}
