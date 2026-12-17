import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type {
  Course,
  GradeRow,
  LetterGradeThreshold,
  Semester,
} from '@/components/calculator/types'
import {
  rowFields,
  withRow,
  withoutCourses,
  withTerm,
  type CourseFields,
  type TermFields,
  type Workspace,
} from '@/lib/workspace'

type CourseId = Course['_id']
interface WorkspaceActions {
  saveCourse: (values: CourseFields, course?: Course) => Promise<CourseId>
  removeCourse: (id: CourseId) => Promise<unknown>
  moveCourse: (id: CourseId, semesterId?: Semester['_id']) => Promise<unknown>
  saveScale: (id: CourseId, thresholds: LetterGradeThreshold[]) => Promise<unknown>
  setTarget: (id: CourseId, targetGrade: number) => void
  saveRow: (id: CourseId, row: GradeRow) => void
  removeRow: (id: CourseId, rowId: string) => void
  clearRows: (id: CourseId) => Promise<unknown>
  saveTerm: (values: TermFields, semester?: Semester) => Promise<Semester['_id']>
  removeTerm: (id: Semester['_id']) => Promise<unknown>
}
interface WorkspaceValue extends Workspace, WorkspaceActions {
  local: boolean
  scope: string
  saving?: boolean
  retry?: () => void
}

const Context = createContext<WorkspaceValue | null>(null)
export function useWorkspace() {
  const value = useContext(Context)
  if (!value) throw new Error('Missing workspace')
  return value
}

const storageKey = 'gradeTracker.local.v1'
function readLocal(): Workspace {
  const stored = localStorage.getItem(storageKey)
  return stored ? JSON.parse(stored) : { courses: [], grades: [], semesters: [] }
}

export function LocalWorkspace({ children }: { children: ReactNode }) {
  const [data, setSnapshot] = useState(readLocal)
  const [error, setError] = useState(false)
  type LocalEdit = (prev: Workspace) => Workspace
  const unsaved = useRef<LocalEdit[]>([])

  function latest() {
    return unsaved.current.reduce((snapshot, apply) => apply(snapshot), readLocal())
  }

  // Apply each edit to the latest saved workspace, including changes from other tabs.
  function persist(edit?: LocalEdit) {
    if (edit) unsaved.current.push(edit)
    const next = latest()
    setSnapshot(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      unsaved.current = []
      setError(false)
    } catch {
      setError(true)
    }
  }
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== null) return
      setSnapshot(latest())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function updateCourse(id: CourseId, patch: Partial<Course>) {
    persist((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c._id === id ? { ...c, ...patch } : c)),
    }))
  }
  const actions: WorkspaceActions = {
    async saveCourse(values, course) {
      if (course) {
        updateCourse(course._id, values)
        return course._id
      }
      const created = {
        ...values,
        _id: crypto.randomUUID() as CourseId,
        userId: 'local',
        createdAt: Date.now(),
      }
      persist((prev) => ({ ...prev, courses: [created, ...prev.courses] }))
      return created._id
    },
    async removeCourse(id) {
      persist((prev) => withoutCourses(prev, new Set([id])))
    },
    async moveCourse(id, semesterId) {
      updateCourse(id, { semesterId })
    },
    async saveScale(id, letterGradeThresholds) {
      updateCourse(id, { letterGradeThresholds })
    },
    setTarget(id, targetGrade) {
      updateCourse(id, { targetGrade })
    },
    saveRow(id, row) {
      const time = Date.now()
      persist((prev) => withRow(prev, id, row, time))
    },
    removeRow(id, rowId) {
      persist((prev) => ({
        ...prev,
        grades: prev.grades.filter((g) => g.courseId !== id || (g.clientRowId ?? g._id) !== rowId),
      }))
    },
    async clearRows(id) {
      persist((prev) => ({ ...prev, grades: prev.grades.filter((g) => g.courseId !== id) }))
    },
    async saveTerm(values, term) {
      const next = {
        _id: term?._id ?? (crypto.randomUUID() as Semester['_id']),
        createdAt: term?.createdAt ?? Date.now(),
        userId: 'local',
        ...values,
        isCurrent: values.status === 'in_progress',
      }
      persist((prev) => withTerm(prev, next))
      return next._id
    },
    async removeTerm(id) {
      persist((prev) =>
        withoutCourses(
          { ...prev, semesters: prev.semesters.filter((s) => s._id !== id) },
          new Set(prev.courses.filter((c) => c.semesterId === id).map((c) => c._id)),
        ),
      )
    },
  }
  return (
    <Context.Provider
      value={{
        ...data,
        ...actions,
        local: true,
        scope: 'local',
        retry: error ? () => persist() : undefined,
      }}
    >
      {children}
    </Context.Provider>
  )
}

// Pending edits live above the routes. Each save captures one course and one row,
// so changing tabs or courses cannot redirect or discard a debounced edit.
interface Edit {
  courseId: CourseId
  apply: (data: Workspace) => Workspace
  send: () => Promise<unknown>
  failed?: boolean
}
function usePendingEdits() {
  const [pending, setPending] = useState(new Map<string, Edit>())
  const timers = useRef(new Map<string, number>())
  function cancel(key: string) {
    window.clearTimeout(timers.current.get(key))
    timers.current.delete(key)
    setPending((prev) => {
      const next = new Map(prev)
      next.delete(key)
      return next
    })
  }
  function queue(key: string, edit: Edit, delay = 300) {
    window.clearTimeout(timers.current.get(key))
    setPending((prev) => new Map(prev).set(key, edit))
    timers.current.set(
      key,
      window.setTimeout(async () => {
        timers.current.delete(key)
        let failed = false
        try {
          await edit.send()
        } catch {
          failed = true
        }
        setPending((prev) => {
          if (prev.get(key) !== edit) return prev
          const next = new Map(prev)
          if (failed) next.set(key, { ...edit, failed })
          else next.delete(key)
          return next
        })
      }, delay),
    )
  }
  useEffect(() => {
    if (!pending.size) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending.size])
  const failed = [...pending].filter(([, edit]) => edit.failed)
  return {
    pending,
    queue,
    cancel,
    retry: failed.length
      ? () => failed.forEach(([key, edit]) => queue(key, { ...edit, failed: false }, 0))
      : undefined,
  }
}

export function CloudWorkspace({
  children,
  userId,
  fallback,
}: {
  children: ReactNode
  userId: string
  fallback: ReactNode
}) {
  const { isAuthenticated } = useConvexAuth()
  const data = useQuery(api.semesters.overview, isAuthenticated ? {} : 'skip') as
    | Workspace
    | undefined
  const addCourse = useMutation(api.courses.add)
  const changeName = useMutation(api.courses.updateName)
  const changeCredits = useMutation(api.courses.updateCredits)
  const changeTarget = useMutation(api.courses.updateTargetGrade)
  const move = useMutation(api.courses.updateSemester)
  const remove = useMutation(api.courses.remove)
  const scale = useMutation(api.courses.updateLetterGradeThresholds)
  const upsert = useMutation(api.grades.upsertRow)
  const removeRow = useMutation(api.grades.removeRow)
  const clearRows = useMutation(api.grades.removeByCourse)
  const addTerm = useMutation(api.semesters.add)
  const termName = useMutation(api.semesters.updateName)
  const termStatus = useMutation(api.semesters.updateStatus)
  const removeTerm = useMutation(api.semesters.remove)
  const { pending, queue, cancel, retry } = usePendingEdits()

  if (!data) return fallback
  const visible = [...pending.values()].reduce((state, edit) => edit.apply(state), data)
  function cancelCourse(id: CourseId) {
    pending.forEach((edit, key) => {
      if (edit.courseId === id) cancel(key)
    })
  }
  const actions: WorkspaceActions = {
    async saveCourse(values, course) {
      if (!course) {
        const { letterGradeThresholds, ...fields } = values
        const id = await addCourse(fields)
        if (letterGradeThresholds) {
          queue(
            'scale:' + id,
            {
              courseId: id,
              send: () => scale({ id, thresholds: letterGradeThresholds }),
              apply: (prev) => ({
                ...prev,
                courses: prev.courses.map((c) =>
                  c._id === id ? { ...c, letterGradeThresholds } : c,
                ),
              }),
            },
            0,
          )
        }
        return id
      }
      const id = course._id
      const { name, credits, semesterId, targetGrade } = values
      await Promise.all([
        name !== course.name && changeName({ id, name }),
        credits !== undefined && credits !== course.credits && changeCredits({ id, credits }),
        semesterId !== course.semesterId && move({ id, semesterId }),
        targetGrade !== undefined &&
          targetGrade !== course.targetGrade &&
          changeTarget({ id, targetGrade }),
      ])
      return id
    },
    async removeCourse(id) {
      await remove({ id })
      cancelCourse(id)
    },
    moveCourse: (id, semesterId) => move({ id, semesterId }),
    saveScale: (id, thresholds) => scale({ id, thresholds }),
    setTarget(id, targetGrade) {
      queue(id, {
        courseId: id,
        send: () => changeTarget({ id, targetGrade }),
        apply: (prev) => ({
          ...prev,
          courses: prev.courses.map((c) => (c._id === id ? { ...c, targetGrade } : c)),
        }),
      })
    },
    saveRow(courseId, row) {
      const time = Date.now()
      queue(
        courseId + ':' + row.id,
        {
          courseId,
          send: () => upsert(rowFields(courseId, row)),
          apply: (prev) => withRow(prev, courseId, row, time),
        },
        visible.grades.some((g) => g.courseId === courseId && (g.clientRowId ?? g._id) === row.id)
          ? 300
          : 0,
      )
    },
    removeRow(courseId, clientRowId) {
      queue(
        courseId + ':' + clientRowId,
        {
          courseId,
          send: () => removeRow({ courseId, clientRowId }),
          apply: (prev) => ({
            ...prev,
            grades: prev.grades.filter(
              (g) => g.courseId !== courseId || (g.clientRowId ?? g._id) !== clientRowId,
            ),
          }),
        },
        0,
      )
    },
    async clearRows(courseId) {
      pending.forEach((edit, key) => {
        if (edit.courseId === courseId && key !== courseId) cancel(key)
      })
      await clearRows({ courseId })
    },
    async saveTerm(values, term) {
      if (!term) return addTerm(values)
      const id = term._id
      if (term.name !== values.name) await termName({ id, name: values.name })
      if (term.status !== values.status) await termStatus({ id, status: values.status })
      return id
    },
    async removeTerm(id) {
      await removeTerm({ id })
      data.courses.filter((c) => c.semesterId === id).forEach((c) => cancelCourse(c._id))
    },
  }
  return (
    <Context.Provider
      value={{ ...visible, ...actions, local: false, scope: userId, saving: !!pending.size, retry }}
    >
      {children}
    </Context.Provider>
  )
}
