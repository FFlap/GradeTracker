import { describe, expect, it } from 'vitest'
import {
  calculateWeightedAverage,
  gradeToRow,
  type Course,
  type Semester,
} from '@/components/calculator/types'
import { type Workspace, withoutCourses, withRow, withTerm } from './workspace'

describe('guest gradebook', () => {
  const term: Semester = {
    _id: 'term' as Semester['_id'],
    userId: 'test',
    name: 'Term',
    createdAt: 0,
    isCurrent: true,
    status: 'in_progress',
  }
  const courses = ['a', 'b'].map((name) => ({
    _id: name as Course['_id'],
    name,
    userId: 'test',
    semesterId: term._id,
    createdAt: 0,
  }))
  const course = courses[0]
  const first = { id: 'row', assignment: '', date: '', weight: '25', grade: '90' }
  const workspace = courses.reduce<Workspace>((prev, c) => withRow(prev, c._id, first, 0), {
    courses,
    semesters: [term],
    grades: [],
  })

  it('keeps edits scoped to a single course and stores the raw grade alongside the numeric value', () => {
    const next = withRow(workspace, course._id, { ...first, grade: '17/20' }, 200)
    expect(next.grades).toHaveLength(workspace.grades.length)
    expect(next.grades[0]).toMatchObject({ gradeInput: '17/20', grade: 85 })
    expect(next.grades[1]).toBe(workspace.grades[1])
    expect(workspace.grades[0].gradeInput).not.toBe('17/20')
    const cleared = withRow(next, course._id, { ...first, grade: '' }, 300)
    expect(calculateWeightedAverage([gradeToRow(cleared.grades[0])])).toBeNull()
  })

  it('removes only grades belonging to the removed courses', () => {
    const next = withoutCourses(workspace, new Set([course._id]))
    expect(next.courses).toHaveLength(workspace.courses.length - 1)
    expect(next.grades).toEqual(workspace.grades.filter((g) => g.courseId !== course._id))
  })

  it('only marks one semester current and preserves courses in completed semesters', () => {
    const next = withTerm(workspace, {
      ...workspace.semesters[0],
      _id: 'next' as Semester['_id'],
      name: 'Next term',
    })
    expect(next.semesters.filter((s) => s.isCurrent).map((s) => s.name)).toEqual(['Next term'])
    expect(next.semesters[1].status).toBe('completed')
    expect(next.courses).toEqual(workspace.courses)
  })
})
