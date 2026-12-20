import { Input, NameInput } from '@/components/ui/input'
import { ScaleEditor } from './ScaleEditor'
import { useState } from 'react'
import { RotateCcw, Info, Plus, SlidersHorizontal, Trash2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { SortableHeader } from '@/components/SortableHeader'
import { Editor, PageHeading, Unavailable } from '@/components/ui/surfaces'
import { useWorkspace } from '@/hooks/useWorkspace'
import { useSessionValue } from '@/hooks/useSessionValue'
import {
  groupGradesByCourseId,
  calculateCoursePercent,
  getCourseLetter,
} from '@/lib/semester-helpers'
import { Gauge } from './Charts'
import {
  compareNumbers,
  compareText,
  cycleSort,
  stableSort,
  toFiniteNumber,
  type SortDirection,
  type SortState,
} from '@/lib/table-sorting'
import { sanitizeNumberInput } from './types'

export interface CourseEntry {
  id: string
  name: string
  grade: string
  credits: string
}

export interface GPAResult {
  gpa: number
  totalCredits: number
  totalPoints: number
}

export interface GPAScaleEntry {
  letter: string
  points: number
}

export interface GPAScaleDraftEntry {
  letter: string
  points: string
}

export const DEFAULT_GPA_SCALE: GPAScaleEntry[] = [
  { letter: 'A+', points: 4.0 },
  { letter: 'A', points: 4.0 },
  { letter: 'A-', points: 3.7 },
  { letter: 'B+', points: 3.3 },
  { letter: 'B', points: 3.0 },
  { letter: 'B-', points: 2.7 },
  { letter: 'C+', points: 2.3 },
  { letter: 'C', points: 2.0 },
  { letter: 'C-', points: 1.7 },
  { letter: 'D+', points: 1.3 },
  { letter: 'D', points: 1.0 },
  { letter: 'D-', points: 0.7 },
  { letter: 'F', points: 0.0 },
]

const GRADE_OPTIONS = DEFAULT_GPA_SCALE.map((entry) => entry.letter)

type GPATableSortColumn = 'course' | 'grade' | 'credits'

export function sortGpaCoursesByGrade(
  courses: readonly CourseEntry[],
  direction: SortDirection,
  gpaScale: readonly GPAScaleEntry[],
) {
  const pointsByLetter = new Map(gpaScale.map((entry) => [entry.letter, entry.points]))

  return stableSort(
    courses,
    direction,
    (course) => {
      const points = pointsByLetter.get(course.grade)
      return points === undefined ? null : { letter: course.grade, points }
    },
    (a, b) => compareNumbers(a.points, b.points) || compareText(a.letter, b.letter),
  )
}

export function createValidatedGPAScale(scaleDraft: GPAScaleDraftEntry[]): GPAScaleEntry[] {
  return scaleDraft.map((entry) => {
    const points = Number.parseFloat(entry.points)

    return {
      letter: entry.letter,
      points: Number.isFinite(points) ? Math.max(0, Math.min(5, points)) : 0,
    }
  })
}

export function calculateGPAResult(
  courses: CourseEntry[],
  gpaScale: GPAScaleEntry[],
): GPAResult | null {
  let totalPoints = 0
  let totalCredits = 0
  const pointsByLetter = new Map(gpaScale.map((entry) => [entry.letter, entry.points]))

  for (const course of courses) {
    const creditsInput = course.credits.trim()
    const credits = creditsInput === '' ? 3 : parseFloat(creditsInput)
    const gradePoints = pointsByLetter.get(course.grade)

    if (isNaN(credits) || credits <= 0 || gradePoints === undefined) continue

    totalPoints += gradePoints * credits
    totalCredits += credits
  }

  if (totalCredits === 0) return null

  return {
    gpa: totalPoints / totalCredits,
    totalCredits,
    totalPoints,
  }
}

const gradeChoices = [
  { value: '', label: 'N/A' },
  ...GRADE_OPTIONS.map((grade) => ({ value: grade, label: grade })),
]

function blankRow(): CourseEntry {
  return { id: crypto.randomUUID(), name: '', credits: '', grade: '' }
}
const scaleValues = (scale: GPAScaleEntry[]) =>
  scale.map((s) => ({ letter: s.letter, value: s.points }))

export function GPACalculator() {
  const { courses, grades, semesters, scope } = useWorkspace()
  const [term, setTerm] = useSessionValue('gpa.term.' + scope, 'all')
  const [draft, setDraft] = useSessionValue<CourseEntry[] | null>('gpa.rows.' + scope, null)
  const [scale, setScale] = useSessionValue('gpa.scale.' + scope, DEFAULT_GPA_SCALE)
  const [sort, setSort] = useSessionValue<SortState<GPATableSortColumn>>('gpa.sort', null)
  const [dialog, setDialog] = useState<'reset' | 'scale' | 'import' | null>(null)
  const [nextTerm, setNextTerm] = useState(term)
  const [undo, setUndo] = useState<CourseEntry[]>([])
  const byCourse = groupGradesByCourseId(grades)
  const fromGradebook = courses
    .filter((c) => term === 'all' || c.semesterId === term)
    .map((c) => {
      const average = calculateCoursePercent(c, byCourse)
      return {
        id: c._id,
        name: c.name,
        grade: average === null ? '' : getCourseLetter(c, average),
        credits: String(c.credits ?? 3),
      }
    })
  const rows =
    draft ??
    (fromGradebook.length ? fromGradebook : [{ id: 'first', name: '', grade: '', credits: '' }])
  const sorted = !sort
    ? rows
    : sort.column === 'grade'
      ? sortGpaCoursesByGrade(rows, sort.direction, scale)
      : sort.column === 'course'
        ? stableSort(rows, sort.direction, (c) => c.name, compareText)
        : stableSort(rows, sort.direction, (c) => toFiniteNumber(c.credits), compareNumbers)
  const result = calculateGPAResult(rows, scale)
  const max = Math.max(...scale.map((s) => s.points))
  const columns = ['course', 'grade', 'credits'] as const
  function change(row: CourseEntry, patch: Partial<CourseEntry>) {
    setDraft(rows.map((c) => (c.id === row.id ? { ...c, ...patch } : c)))
  }
  function load(value: string) {
    setTerm(value)
    setUndo([])
    setDraft(value === 'blank' ? [blankRow()] : null)
  }
  function applySource(value: string) {
    if (draft) {
      setNextTerm(value)
      setDialog('import')
    } else load(value)
  }
  return (
    <div className="page">
      <PageHeading title="GPA Calculator">
        <div className="cluster">
          {courses.length > 0 && (
            <Select
              className="source-select"
              label="Load courses"
              value={draft ? 'draft' : term}
              onChange={applySource}
              options={[
                ...(draft ? [{ value: 'draft', label: 'Custom scenario', disabled: true }] : []),
                { value: 'all', label: 'All courses' },
                ...semesters.map((s) => ({ value: s._id, label: s.name })),
              ]}
            />
          )}
          <Button variant="outline" onClick={() => setDialog('reset')}>
            <RotateCcw />
            Reset
          </Button>
        </div>
      </PageHeading>
      <div className="columns">
        <section className="panel">
          <div className="toolbar">
            <h2>Courses</h2>
            <Button
              size="sm"
              onClick={() => {
                const row = blankRow()
                setDraft([...rows, row])
                requestAnimationFrame(() => document.getElementById('course-' + row.id)?.focus())
              }}
            >
              <Plus />
              Add course
            </Button>
          </div>
          <div role="table" aria-label="GPA courses">
            <div role="row" className="data-head gpa-grid">
              {columns.map((col) => (
                <SortableHeader
                  key={col}
                  label={col === 'course' ? 'Course' : col === 'grade' ? 'Grade' : 'Credits'}
                  direction={sort?.column === col ? sort.direction : null}
                  onClick={() => setSort(cycleSort(sort, col))}
                />
              ))}
              <span role="columnheader" className="sr-only">
                Remove
              </span>
            </div>
            {sorted.map((row) => (
              <div role="row" key={row.id} className="data-row gpa-grid">
                <div role="cell">
                  <NameInput
                    id={'course-' + row.id}
                    aria-label="Course name"
                    className="-ml-2 font-medium"
                    value={row.name}
                    placeholder="Course name"
                    onChange={(e) => change(row, { name: e.target.value })}
                  />
                </div>
                <div role="cell">
                  <span className="mobile-label">Grade</span>
                  <Select
                    label={'Grade for ' + (row.name || 'course')}
                    value={row.grade}
                    onChange={(grade) => change(row, { grade })}
                    options={gradeChoices}
                  />
                </div>
                <div role="cell">
                  <span className="mobile-label">Credits</span>
                  <Input
                    inputMode="decimal"
                    aria-label={'Credits for ' + (row.name || 'course')}
                    value={row.credits}
                    aria-invalid={!!row.credits && !(Number(row.credits) > 0)}
                    placeholder="3"
                    onChange={(e) => change(row, { credits: sanitizeNumberInput(e.target.value) })}
                  />
                </div>
                <div role="cell">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={'Remove ' + (row.name || 'course')}
                    onClick={() => {
                      setUndo((prev) => [...prev, row])
                      setDraft(rows.filter((r) => r.id !== row.id))
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          {undo.length > 0 && (
            <div className="footline">
              Removed {undo.length} {undo.length === 1 ? 'course' : 'courses'}
              <Button
                variant="link"
                size="sm"
                onClick={() => {
                  setDraft([...rows, ...undo])
                  setUndo([])
                }}
              >
                <Undo2 />
                Undo
              </Button>
            </div>
          )}
          <p className="grade-help">
            <Info className="icon" />
            Edits here stay separate from your gradebook. Blank credits count as 3.
          </p>
        </section>
        <aside className="panel result-panel">
          <div className="between">
            <h2>GPA summary</h2>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Edit GPA scale"
              title="Edit GPA scale"
              onClick={() => setDialog('scale')}
            >
              <SlidersHorizontal />
            </Button>
          </div>
          <Gauge
            ratio={result && max ? result.gpa / max : null}
            value={result ? result.gpa.toFixed(2) : null}
            label={'GPA out of ' + max.toFixed(1)}
          />
          <dl className="metric-list" aria-live="polite">
            <div>
              <dt>Graded credits</dt>
              <dd>{result ? Number(result.totalCredits.toFixed(2)) : <Unavailable />}</dd>
            </div>
            <div>
              <dt>Grade points</dt>
              <dd>{result ? Number(result.totalPoints.toFixed(2)) : <Unavailable />}</dd>
            </div>
          </dl>
          {rows.some((r) => r.credits && !(Number(r.credits) > 0)) && (
            <p className="error">Credits must be greater than zero.</p>
          )}
          {!result && <p className="meta">Select a letter grade to calculate your GPA.</p>}
        </aside>
      </div>
      {dialog === 'scale' && (
        <ScaleEditor
          gpa
          title="GPA scale"
          values={scaleValues(scale)}
          defaults={scaleValues(DEFAULT_GPA_SCALE)}
          onClose={() => setDialog(null)}
          onSave={(values) =>
            setScale(
              createValidatedGPAScale(
                values.map((v) => ({ letter: v.letter, points: String(v.value) })),
              ),
            )
          }
        />
      )}
      {(dialog === 'reset' || dialog === 'import') && (
        <Editor
          title={dialog === 'reset' ? 'Reset calculator?' : 'Load courses?'}
          submit={dialog === 'reset' ? 'Reset' : 'Load courses'}
          onClose={() => setDialog(null)}
          onSave={() => load(dialog === 'reset' ? 'blank' : nextTerm)}
        >
          <p>
            This replaces the courses in this calculation. Your gradebook and GPA scale stay
            unchanged.
          </p>
        </Editor>
      )}
    </div>
  )
}
