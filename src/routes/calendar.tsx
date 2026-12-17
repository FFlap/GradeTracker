import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, ArrowUpRight, Plus } from 'lucide-react'
import { useWorkspace } from '@/hooks/useWorkspace'
import { useSessionValue } from '@/hooks/useSessionValue'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Input, PercentInput } from '@/components/ui/input'
import { Editor, Modal, PageHeading } from '@/components/ui/surfaces'
import { formatGradeInputForDisplay, type Course, type Grade } from '@/components/calculator/types'
import {
  buildCalendarGrid,
  buildUpcomingAssessments,
  countAssessmentsInMonth,
  countDueBetween,
  formatDayLabel,
  formatMonthLabel,
  getDatePlusDaysISO,
  groupAssessmentsByDate,
  isCompletedAssessment,
  parseISODate,
  toISODate,
} from '@/lib/calendar-helpers'

export const Route = createFileRoute('/calendar')({ component: CalendarPage })

type Assessment = Grade & { courseId: Course['_id']; dueDate: string; courseName: string }
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function CalendarPage() {
  const { grades, courses, scope } = useWorkspace()
  const today = toISODate(new Date())
  const [cursor, setCursor] = useSessionValue('calendar.month.' + scope, today)
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const month = parseISODate(cursor)!
  const year = month.getFullYear()
  const names = new Map(courses.map((c) => [c._id, c.name]))
  const items: Assessment[] = grades.flatMap((g) =>
    g.dueDate && g.courseId
      ? [
          {
            ...g,
            courseId: g.courseId,
            dueDate: g.dueDate,
            courseName: names.get(g.courseId) ?? 'Course',
          },
        ]
      : [],
  )
  const upcoming = buildUpcomingAssessments(items, today)
  const byDate = groupAssessmentsByDate(items)
  const dayItems = open ? (byDate.get(open) ?? []) : []
  const changeMonth = (index: number) => setCursor(toISODate(new Date(year, index, 1)))
  function close() {
    setOpen(null)
    setAdding(false)
  }
  return (
    <div className="page">
      <PageHeading title="Calendar">
        <div className="cluster calendar-controls">
          <Button variant="outline" onClick={() => setCursor(today)}>
            Today
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => changeMonth(month.getMonth() - 1)}
          >
            <ChevronLeft />
          </Button>
          <Select
            className="source-select"
            label="Month"
            value={String(month.getMonth())}
            onChange={(value) => changeMonth(Number(value))}
            options={Array.from({ length: 12 }, (_, i) => ({
              value: String(i),
              label: formatMonthLabel({ year, month: i }),
            }))}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            onClick={() => changeMonth(month.getMonth() + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </PageHeading>
      <div className="columns">
        <section className="panel overflow-hidden">
          <div className="calendar-grid bg-muted">
            {weekdays.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div key={cursor} className="calendar-grid animate-enter">
            {buildCalendarGrid(month).map(({ key, iso, day }) => {
              if (!iso) return <div className="day bg-muted/40" key={key} />
              const events = byDate.get(iso) ?? []
              return (
                <button
                  className="day"
                  key={key}
                  aria-current={iso === today ? 'date' : undefined}
                  aria-label={formatDayLabel(iso) + ', ' + events.length + ' assignments'}
                  onClick={() => setOpen(iso)}
                >
                  <span className="day-number">{day}</span>
                  {events.slice(0, 2).map((item) => (
                    <span
                      key={item._id}
                      className="event"
                      data-complete={isCompletedAssessment(item)}
                    >
                      <span>{item.assignmentName || item.courseName}</span>
                    </span>
                  ))}
                  {events.length > 2 && (
                    <span className="more-events">+{events.length - 2} more</span>
                  )}
                </button>
              )
            })}
          </div>
          <div className="footline">
            <span>{countAssessmentsInMonth(items, month)} due this month</span>
            <span>
              {countDueBetween(upcoming, today, getDatePlusDaysISO(today, 7))} due in the next week
            </span>
          </div>
        </section>
        <aside className="panel result-panel">
          <div className="between">
            <h2>Upcoming</h2>
            <span className="meta">Next 30 days</span>
          </div>
          {!upcoming.length ? (
            <p className="meta">No outstanding assignments.</p>
          ) : (
            <div>
              {upcoming.map((item) => (
                <button key={item._id} className="deadline" onClick={() => setOpen(item.dueDate)}>
                  <span>
                    <b>{item.assignmentName || 'Untitled assignment'}</b>
                    <span className="meta">{item.courseName}</span>
                  </span>
                  <time dateTime={item.dueDate}>
                    {parseISODate(item.dueDate)?.toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
      {open &&
        (adding ? (
          <NewAssignment date={open} onClose={close} />
        ) : (
          <Modal title={formatDayLabel(open)} onClose={close}>
            <div className="stack">
              {!dayItems.length && <p className="meta">No assignments due.</p>}
              {dayItems.map((item) => (
                <Link
                  key={item._id}
                  className="between rounded-sm bg-muted p-3 hover:bg-secondary"
                  to="/grade-calculator"
                  search={{ courseId: item.courseId }}
                >
                  <div className="min-w-0 flex-1 wrap-anywhere">
                    <b>{item.assignmentName || 'Untitled assignment'}</b>
                    <p className="meta">
                      {item.courseName} ·{' '}
                      {isCompletedAssessment(item)
                        ? formatGradeInputForDisplay(item.gradeInput ?? '')
                        : 'Pending'}
                      {item.weight > 0 && ' · ' + item.weight + '%' + ' weight'}
                    </p>
                  </div>
                  <ArrowUpRight className="icon" />
                </Link>
              ))}
              {courses.length > 0 ? (
                <Button onClick={() => setAdding(true)}>
                  <Plus />
                  Add assignment
                </Button>
              ) : (
                <Button asChild>
                  <Link to="/">Add a course first</Link>
                </Button>
              )}
            </div>
          </Modal>
        ))}
    </div>
  )
}

function NewAssignment({ date, onClose }: { date: string; onClose: () => void }) {
  const { courses, saveRow } = useWorkspace()
  const [course, setCourse] = useState(courses[0]._id)
  const [name, setName] = useState('')
  const [weight, setWeight] = useState('')
  return (
    <Editor
      title="Add assignment"
      submit="Add assignment"
      onClose={onClose}
      onSave={() =>
        saveRow(course, {
          id: crypto.randomUUID(),
          assignment: name.trim(),
          date,
          grade: '',
          weight,
        })
      }
    >
      <p className="meta">{formatDayLabel(date)}</p>
      <label className="field">
        Assignment name
        <Input required pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="field">
        Course
        <Select
          label="Course"
          value={course}
          onChange={(value) => setCourse(value as Course['_id'])}
          options={courses.map((c) => ({ value: c._id, label: c.name }))}
        />
      </div>
      <label className="field">
        Weight
        <PercentInput
          type="number"
          step="any"
          min="0"
          max="100"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
        />
      </label>
    </Editor>
  )
}
