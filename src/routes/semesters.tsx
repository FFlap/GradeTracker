import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { ChevronDown, GripVertical, Pencil, Plus } from 'lucide-react'
import { CourseIcon } from '@/components/Icons'
import { CourseEditor } from '@/components/CourseEditor'
import { SortableHeader } from '@/components/SortableHeader'
import { Button } from '@/components/ui/button'
import { TermEditor } from '@/components/TermEditor'
import { PageHeading, Unavailable } from '@/components/ui/surfaces'
import { useWorkspace } from '@/hooks/useWorkspace'
import { useSessionValue } from '@/hooks/useSessionValue'
import {
  calculateCoursePercent,
  calculateCumulativeSemesterStats,
  calculateTermGpa,
  getCourseCredits,
  getCourseLetter,
  groupGradesByCourseId,
  groupCoursesBySemesterId,
  sortSemesterCourses,
  sortSemestersForDisplay,
  updateSemesterCourseSorts,
  type SemesterCourseSorts,
} from '@/lib/semester-helpers'
import type { Course, Semester } from '@/components/calculator/types'

export const Route = createFileRoute('/semesters')({ component: SemestersPage })

type Dialog =
  | { type: 'term'; semester?: Semester }
  | { type: 'course'; course?: Course; semesterId?: Semester['_id'] }
type Move = { course: Course; semesterId?: Semester['_id'] }

function SemestersPage() {
  const { semesters, courses, grades, scope, moveCourse } = useWorkspace()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [collapsed, setCollapsed] = useSessionValue<string[]>('terms.collapsed.' + scope, [])
  const [sorts, setSorts] = useSessionValue<SemesterCourseSorts>('terms.sort.' + scope, {})
  const [drag, setDrag] = useState<Course | null>(null)
  const [over, setOver] = useState('')
  const [failed, setFailed] = useState<Move | null>(null)
  const byTerm = groupCoursesBySemesterId(courses)
  const byCourse = groupGradesByCourseId(grades)
  const summary = calculateCumulativeSemesterStats(courses, semesters, byCourse)
  const groups: (Semester | null)[] = sortSemestersForDisplay(semesters)
  if (byTerm.has('unassigned') || !!drag || !groups.length) groups.push(null)
  function stopDrag() {
    setDrag(null)
    setOver('')
  }
  async function move({ course, semesterId }: Move) {
    stopDrag()
    setFailed(null)
    if (semesterId === course.semesterId) return
    try {
      await moveCourse(course._id, semesterId)
      setCollapsed((prev) => prev.filter((k) => k !== (semesterId ?? 'unassigned')))
    } catch {
      setFailed({ course, semesterId })
    }
  }
  function close() {
    setDialog(null)
  }
  return (
    <div className="page">
      <PageHeading title="Semesters">
        <Button className="add-semester" onClick={() => setDialog({ type: 'term' })}>
          <Plus />
          <span>Add semester</span>
        </Button>
      </PageHeading>
      <div className="columns">
        <div className="stack">
          {failed && (
            <div role="alert" className="error between">
              Couldn’t move {failed.course.name}.
              <Button variant="outline" size="sm" onClick={() => move(failed)}>
                Try again
              </Button>
            </div>
          )}
          {groups.map((term) => {
            const id = term?._id ?? 'unassigned'
            const name = term?.name ?? 'Unassigned'
            const rows = sortSemesterCourses(byTerm.get(id) ?? [], byCourse, sorts[id] ?? null)
            const gpa = calculateTermGpa(id, byTerm, byCourse)
            const open = !collapsed.includes(id)
            const target = over === id && (drag?.semesterId ?? 'unassigned') !== id
            return (
              <section
                key={id}
                className="panel term"
                data-target={target}
                onDragOver={(e) => {
                  if (!drag) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  setOver(id)
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver('')
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  if (drag) void move({ course: drag, semesterId: term?._id })
                }}
              >
                <div className="toolbar">
                  <h2>
                    <button
                      className="cluster text-left"
                      aria-expanded={open}
                      onClick={() =>
                        setCollapsed(open ? [...collapsed, id] : collapsed.filter((k) => k !== id))
                      }
                    >
                      <ChevronDown
                        className={'icon transition-transform ' + (open ? '' : '-rotate-90')}
                      />
                      {name}
                    </button>
                  </h2>
                  <div className="cluster">
                    {term && (
                      <span className={term.isCurrent ? 'badge positive' : 'badge pending'}>
                        {term.isCurrent ? 'In progress' : 'Completed'}
                      </span>
                    )}
                    {term && (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title="Edit semester"
                        aria-label={'Edit ' + name}
                        onClick={() => setDialog({ type: 'term', semester: term })}
                      >
                        <Pencil />
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ type: 'course', semesterId: term?._id })}
                    >
                      <Plus />
                      <span>Add course</span>
                    </Button>
                  </div>
                </div>
                <div className="drop-area" aria-hidden="true">
                  <div>
                    Move {drag?.name} to {name}
                  </div>
                </div>
                {open &&
                  (rows.length ? (
                    <div role="table" aria-label={name + ' courses'} className="animate-enter">
                      <div role="row" className="data-head term-grid">
                        {(['course', 'credits', 'grade'] as const).map((column) => (
                          <SortableHeader
                            key={column}
                            label={
                              column === 'course'
                                ? 'Course'
                                : column === 'credits'
                                  ? 'Credits'
                                  : 'Grade'
                            }
                            direction={sorts[id]?.column === column ? sorts[id].direction : null}
                            onClick={() => setSorts(updateSemesterCourseSorts(sorts, id, column))}
                          />
                        ))}
                        <span role="columnheader" className="sr-only">
                          Edit
                        </span>
                      </div>
                      {rows.map((course) => {
                        const percent = calculateCoursePercent(course, byCourse)
                        return (
                          <div
                            role="row"
                            className="data-row term-grid"
                            draggable
                            key={course._id}
                            onDragStart={(e) => {
                              setDrag(course)
                              e.dataTransfer.effectAllowed = 'move'
                              e.dataTransfer.setData('text/plain', course._id)
                            }}
                            onDragEnd={stopDrag}
                          >
                            <div role="cell" className="term-course">
                              <GripVertical className="icon cursor-grab text-faint" />
                              <CourseIcon course={course} />
                              <Link
                                to="/grade-calculator"
                                search={{ courseId: course._id }}
                                className="font-medium hover:underline"
                              >
                                {course.name}
                              </Link>
                            </div>
                            <span role="cell">{getCourseCredits(course)}</span>
                            <span role="cell" className="font-medium">
                              {percent === null ? <Unavailable /> : percent.toFixed(1) + '%'}{' '}
                              {percent !== null && (
                                <span className="meta">{getCourseLetter(course, percent)}</span>
                              )}
                            </span>
                            <div role="cell">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={'Edit ' + course.name}
                                title="Edit course"
                                onClick={() => setDialog({ type: 'course', course })}
                              >
                                <Pencil />
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="border-t p-panel text-muted-foreground">No courses yet.</p>
                  ))}
                {rows.length > 0 && (
                  <div className="footline">
                    <span>{rows.reduce((n, c) => n + getCourseCredits(c), 0)} credits</span>
                    <span>
                      Term GPA{' '}
                      <b className="ml-1 text-foreground">{gpa?.toFixed(2) ?? <Unavailable />}</b>
                    </span>
                  </div>
                )}
              </section>
            )
          })}
        </div>
        <aside className="panel result-panel">
          <h2>Academic summary</h2>
          <div className="stack gap-1">
            <span className="number">{summary.gpa?.toFixed(2) ?? <Unavailable />}</span>
            <span className="meta">Cumulative GPA</span>
          </div>
          <dl className="metric-list border-t pt-5">
            <div>
              <dt>Total credits</dt>
              <dd>{summary.credits}</dd>
            </div>
            <div>
              <dt>Completed semesters</dt>
              <dd>{summary.semestersCompleted}</dd>
            </div>
          </dl>
        </aside>
      </div>
      {dialog?.type === 'course' && (
        <CourseEditor course={dialog.course} semesterId={dialog.semesterId} onClose={close} />
      )}
      {dialog?.type === 'term' && <TermEditor semester={dialog.semester} onClose={close} />}
    </div>
  )
}
