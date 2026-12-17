import type { Course, Grade, GradeRow, Semester } from '@/components/calculator/types'
import { parseGradeInput } from '@/components/calculator/types'

export interface Workspace {
  courses: Course[]
  grades: Grade[]
  semesters: Semester[]
}

export type CourseFields = Pick<
  Course,
  'name' | 'credits' | 'semesterId' | 'targetGrade' | 'letterGradeThresholds'
>
export type TermFields = Pick<Semester, 'name' | 'status'>

export function rowFields(courseId: Course['_id'], row: GradeRow) {
  return {
    courseId,
    clientRowId: row.id,
    assignmentName: row.assignment,
    dueDate: row.date,
    gradeInput: row.grade,
    grade: parseGradeInput(row.grade) ?? 0,
    weightInput: row.weight,
    weight: Number.parseFloat(row.weight) || 0,
  }
}

export function withRow(
  data: Workspace,
  courseId: Course['_id'],
  row: GradeRow,
  createdAt: number,
): Workspace {
  const fields = rowFields(courseId, row)
  const existing = data.grades.find(
    (g) => g.courseId === courseId && (g.clientRowId ?? g._id) === row.id,
  )
  const grades = existing
    ? data.grades.map((g) => (g === existing ? { ...g, ...fields } : g))
    : [...data.grades, { ...fields, _id: row.id as Grade['_id'], userId: 'local', createdAt }]
  return { ...data, grades }
}

export function withoutCourses(data: Workspace, ids: Set<string>): Workspace {
  return {
    ...data,
    courses: data.courses.filter((c) => !ids.has(c._id)),
    grades: data.grades.filter((g) => !g.courseId || !ids.has(g.courseId)),
  }
}

export function withTerm(data: Workspace, term: Semester): Workspace {
  const others = data.semesters.filter((s) => s._id !== term._id)
  const semesters = term.isCurrent
    ? others.map((s) => ({ ...s, status: 'completed' as const, isCurrent: false }))
    : others
  return { ...data, semesters: [term, ...semesters] }
}
