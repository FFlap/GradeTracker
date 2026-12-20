import { PercentInput } from '@/components/ui/input'
import { CourseDropdown } from './CourseDropdown'
import { calculateWeightedAverage, gradeToRow, sanitizeNumberInput, type Course } from './types'
import { RotateCcw, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SortableHeader } from '@/components/SortableHeader'
import { PageHeading } from '@/components/ui/surfaces'
import { useWorkspace } from '@/hooks/useWorkspace'
import { useSessionValue } from '@/hooks/useSessionValue'
import { Gauge } from './Charts'
import {
  compareNumbers,
  compareText,
  cycleSort,
  stableSort,
  toFiniteNumber,
  type SortState,
} from '@/lib/table-sorting'

type FinalExamRowKey = 'currentGrade' | 'finalWeight' | 'targetGrade'
type FinalExamSortColumn = 'metric' | 'value'
type FinalExamRow = {
  key: FinalExamRowKey
  label: string
  description: string
  inputId: string
  descriptionId: string
  placeholder: string
  value: string
}

type FinalExamValues = Record<FinalExamRowKey, string>

export const FINAL_EXAM_ROWS: readonly FinalExamRow[] = [
  {
    key: 'currentGrade',
    label: 'Current grade',
    description: 'Your grade before the final exam',
    inputId: 'current-grade',
    descriptionId: 'current-grade-description',
    placeholder: '88',
    value: '',
  },
  {
    key: 'finalWeight',
    label: 'Final exam weight',
    description: 'How much the final counts',
    inputId: 'final-weight',
    descriptionId: 'final-weight-description',
    placeholder: '40',
    value: '',
  },
  {
    key: 'targetGrade',
    label: 'Target grade',
    description: 'The overall grade you want',
    inputId: 'target-grade',
    descriptionId: 'target-grade-description',
    placeholder: '90',
    value: '',
  },
]

export function buildFinalExamRows(values: FinalExamValues) {
  return FINAL_EXAM_ROWS.map((row) => ({
    ...row,
    value: values[row.key],
  }))
}

export function sortFinalExamRows(
  rows: readonly FinalExamRow[],
  sort: SortState<FinalExamSortColumn>,
) {
  if (!sort) return [...rows]

  if (sort.column === 'metric') {
    return stableSort(rows, sort.direction, (row) => row.label, compareText)
  }

  return stableSort(rows, sort.direction, (row) => toFiniteNumber(row.value), compareNumbers)
}

const blank = { currentGrade: '', finalWeight: '', targetGrade: '' }
export function FinalGradeCalculator() {
  const { courses, grades, scope } = useWorkspace()
  const [selected, setSelected] = useSessionValue<Course['_id'] | null>(
    'exam.course.' + scope,
    null,
  )
  const [draft, setDraft] = useSessionValue<FinalExamValues | null>('exam.draft.' + scope, null)
  const [sort, setSort] = useSessionValue<SortState<FinalExamSortColumn>>('exam.sort', null)
  const course = courses.find((c) => c._id === selected)
  const average =
    course &&
    calculateWeightedAverage(grades.filter((g) => g.courseId === course._id).map(gradeToRow))
  const current = average?.average
  const weight = average?.totalWeight
  const values =
    draft ??
    (course
      ? {
          currentGrade: current == null ? '' : String(Number(current.toFixed(3))),
          finalWeight: weight && weight < 100 ? String(Number((100 - weight).toFixed(3))) : '',
          targetGrade: String(course.targetGrade ?? 80),
        }
      : blank)
  const rows = sortFinalExamRows(buildFinalExamRows(values), sort)
  const final = Number(values.finalWeight)
  const invalidWeight = !!values.finalWeight && !(final > 0 && final <= 100)
  const ready = rows.every((r) => r.value && Number.isFinite(Number(r.value))) && !invalidWeight
  const earned = Number(values.currentGrade) * (1 - final / 100)
  const needed = ready
    ? Math.ceil(((Number(values.targetGrade) - earned) * 1000) / final - 1e-9) / 10
    : null
  function select(id: Course['_id'] | null) {
    setSelected(id)
    setDraft(null)
  }
  return (
    <div className="page">
      <PageHeading title="Final Exam Calculator" />
      <div className="columns">
        <section className="panel">
          <div className="toolbar exam-toolbar">
            <h2 className="mr-auto">Exam details</h2>
            {courses.length > 0 && (
              <div className="exam-source min-w-0 w-64">
                <CourseDropdown
                  courses={courses}
                  selectedCourseId={course?._id ?? null}
                  onSelectCourse={select}
                  disabled={false}
                  placeholder="Load course"
                />
              </div>
            )}
            {rows.some((row) => row.value) && (
              <Button variant="outline" onClick={() => select(null)}>
                <RotateCcw />
                Reset
              </Button>
            )}
          </div>
          <div role="table" aria-label="Exam details">
            <div role="row" className="data-head exam-grid">
              {(['metric', 'value'] as const).map((col) => (
                <SortableHeader
                  key={col}
                  label={col === 'metric' ? 'Grade component' : 'Value'}
                  direction={sort?.column === col ? sort.direction : null}
                  onClick={() => setSort(cycleSort(sort, col))}
                />
              ))}
            </div>
            {rows.map((row) => (
              <div role="row" className="data-row exam-grid py-4" key={row.key}>
                <div role="cell">
                  <label htmlFor={row.inputId} className="font-semibold">
                    {row.label}
                  </label>
                  <div className="meta" id={row.descriptionId}>
                    {row.description}
                  </div>
                </div>
                <div role="cell">
                  <PercentInput
                    id={row.inputId}
                    aria-describedby={row.descriptionId}
                    value={row.value}
                    placeholder={row.placeholder}
                    aria-invalid={row.key === 'finalWeight' && invalidWeight}
                    onChange={(e) =>
                      setDraft({ ...values, [row.key]: sanitizeNumberInput(e.target.value) })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
          {course && (
            <p className="grade-help">
              <Info className="icon" />
              The initial exam weight assumes the final covers all remaining work. Adjust it to test
              a different scenario.
            </p>
          )}
        </section>
        <aside className="panel result-panel" aria-live="polite">
          <h2>Required score</h2>
          <Gauge
            ratio={needed === null ? null : needed / 100}
            value={needed === null ? null : Math.max(0, needed).toFixed(1) + '%'}
            label="On the final"
          />
          {invalidWeight ? (
            <p className="error">Exam weight must be greater than 0% and at most 100%.</p>
          ) : (
            <p className="text-ink">
              {needed === null
                ? 'Enter your current grade, final weight, and target to see the score you need.'
                : needed <= 0
                  ? 'You have already earned enough points for this target.'
                  : needed > 100
                    ? 'This target requires extra credit. A perfect final would give you ' +
                      (earned + final).toFixed(1) +
                      '%.'
                    : 'Score at least ' +
                      needed.toFixed(1) +
                      '% on your final to finish with ' +
                      values.targetGrade +
                      '%.'}
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}
