import { useEffect, useRef, useState } from 'react'
import { Check, Info, ListFilter, Plus, Undo2 } from 'lucide-react'
import { SortableHeader } from '@/components/SortableHeader'
import { Button } from '@/components/ui/button'
import { Menu, MenuItem } from '@/components/ui/surfaces'
import type { GradeSheet } from './GradeCalculator'
import { useSessionValue } from '@/hooks/useSessionValue'
import {
  compareDates,
  compareNumbers,
  compareText,
  cycleSort,
  stableSort,
  toFiniteNumber,
  toTimestamp,
  type SortState,
} from '@/lib/table-sorting'
import { GradeRow, isGraded } from './GradeRow'
import { hasAssignmentData, parseGradeInput, type GradeRow as Row } from './types'

const labels = { assignment: 'Assignment', date: 'Due date', weight: 'Weight', grade: 'Grade' }
type Column = keyof typeof labels
const columns = Object.keys(labels) as Column[]
const statuses = ['All', 'Graded', 'Pending'] as const
type Filter = (typeof statuses)[number]

function sortRows(rows: Row[], sort: SortState<Column>) {
  if (!sort) return rows
  switch (sort.column) {
    case 'assignment':
      return stableSort(rows, sort.direction, (row) => row.assignment, compareText)
    case 'date':
      return stableSort(rows, sort.direction, (row) => toTimestamp(row.date), compareDates)
    case 'grade':
      return stableSort(rows, sort.direction, (row) => parseGradeInput(row.grade), compareNumbers)
    case 'weight':
      return stableSort(rows, sort.direction, (row) => toFiniteNumber(row.weight), compareNumbers)
  }
}

export function GradeTable({ id, name, rows, changeRow, deleteRow }: GradeSheet) {
  const [sort, setSort] = useSessionValue<SortState<Column>>('sort.' + id, null)
  const [filter, setFilter] = useSessionValue<Filter>('filter.' + id, 'All')
  const [editing, setEditing] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<Row[]>([])
  const [focusId, setFocusId] = useState('')
  const table = useRef<HTMLElement>(null)
  const visible = sortRows(
    rows.filter(
      (row) =>
        editing === row.id ||
        filter === 'All' ||
        (hasAssignmentData(row) && (filter === 'Graded') === isGraded(row)),
    ),
    sort,
  )
  const total = Number(rows.reduce((sum, row) => sum + (parseFloat(row.weight) || 0), 0).toFixed(3))
  const count = rows.filter(isGraded).length
  const assignments = rows.filter(hasAssignmentData).length
  useEffect(() => {
    if (!deleted.length) return
    const timer = setTimeout(() => setDeleted([]), 8000)
    return () => clearTimeout(timer)
  }, [deleted])
  useEffect(() => {
    if (!focusId) return
    const input = table.current?.querySelector<HTMLTextAreaElement>(
      '[data-row="' + focusId + '"] textarea',
    )
    if (input) {
      input.focus()
      input.select()
      setFocusId('')
    }
  }, [focusId, rows])

  function add(row?: Row) {
    const next = {
      id: crypto.randomUUID(),
      assignment: row ? row.assignment + ' copy' : '',
      date: row?.date ?? '',
      weight: row?.weight ?? '',
      grade: row?.grade ?? '',
    }
    setFilter('All')
    changeRow(next)
    setFocusId(next.id)
  }
  function onSort(column: Column) {
    setSort((current) => cycleSort(current, column))
  }
  return (
    <section className="panel grades" ref={table}>
      <div className="toolbar">
        <h2>Assignments</h2>
        <div className="cluster">
          <Menu
            label="Filter assignments"
            trigger={
              <Button variant="outline" size="sm" aria-label={'Filter assignments, ' + filter}>
                <ListFilter />
                <span className={filter === 'All' ? 'hide-small' : ''}>
                  {filter === 'All' ? 'Filter' : filter}
                </span>
              </Button>
            }
          >
            {statuses.map((status) => (
              <MenuItem key={status} onSelect={() => setFilter(status)}>
                {status === 'All' ? 'All assignments' : status}
                {status === filter && <Check className="ml-auto" />}
              </MenuItem>
            ))}
            <div className="mobile-sort">
              {columns.map((col) => (
                <MenuItem key={col} onSelect={() => onSort(col)}>
                  Sort by {labels[col].toLowerCase()}{' '}
                  {sort?.column === col && (sort.direction === 'asc' ? '↑' : '↓')}
                </MenuItem>
              ))}
            </div>
          </Menu>
          <Button size="sm" onClick={() => add()} aria-label="Add assignment">
            <Plus />
            Add<span className="hide-small -ml-1">assignment</span>
          </Button>
        </div>
      </div>
      <div
        role="table"
        onFocus={(e) =>
          setEditing(e.target.closest<HTMLElement>('[data-row]')?.dataset.row ?? null)
        }
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setEditing(null)
        }}
        aria-label={name + ' assignments'}
      >
        <div role="row" className="data-head assignment-grid">
          {columns.map((col) => (
            <SortableHeader
              key={col}
              className={col === 'date' ? 'date-heading' : undefined}
              label={labels[col]}
              align={col === 'weight' || col === 'grade' ? 'center' : 'left'}
              direction={sort?.column === col ? sort.direction : null}
              onClick={() => onSort(col)}
            />
          ))}
          <span role="columnheader" className="status-heading text-center">
            Status
          </span>
          <span role="columnheader" className="sr-only">
            Actions
          </span>
        </div>
        {visible.map((row) => (
          <GradeRow
            key={row.id}
            row={row}
            onChange={changeRow}
            onCopy={() => add(row)}
            onRemove={() => {
              deleteRow(row.id)
              setDeleted((prev) => [...prev, row])
            }}
          />
        ))}
      </div>
      {!visible.length && (
        <div className="empty border-t">
          {filter !== 'All' ? (
            <>
              No {filter.toLowerCase()} assignments.
              <Button variant="link" onClick={() => setFilter('All')}>
                Show all
              </Button>
            </>
          ) : (
            <>
              <h3>Add your first assignment</h3>
              <p className="meta">You can add the grade later.</p>
            </>
          )}
        </div>
      )}
      {assignments > 0 && (
        <div className="footline">
          <span>
            {count} of {assignments} graded
          </span>
          <span className={total > 100 ? 'text-destructive' : ''}>
            Total weight <strong className="ml-1">{total}%</strong>
          </span>
        </div>
      )}
      {total > 100 && (
        <p className="error mx-panel mb-4" role="alert">
          Assignment weights exceed 100%.
        </p>
      )}
      {deleted.length > 0 && (
        <div className="toast" role="status">
          {deleted.length === 1 ? 'Assignment deleted' : deleted.length + ' assignments deleted'}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              deleted.forEach(changeRow)
              setDeleted([])
            }}
          >
            <Undo2 />
            Undo
          </Button>
        </div>
      )}
      <p className="grade-help">
        <Info className="icon" />
        Enter grades as percentages, points (17/20), or letters (A-).
      </p>
    </section>
  )
}
