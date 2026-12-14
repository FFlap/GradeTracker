// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getFunctionName } from 'convex/server'
import { type Course, gradeToRow } from '@/components/calculator/types'
import { withRow, type Workspace } from '@/lib/workspace'
import { CloudWorkspace, LocalWorkspace, useWorkspace } from './useWorkspace'

const courses = ['a', 'b'].map((name) => ({
  _id: name as Course['_id'],
  name,
  userId: 'student',
  createdAt: 0,
}))
const data = courses.reduce<Workspace>(
  (prev, course) =>
    withRow(
      prev,
      course._id,
      {
        id: 'row',
        assignment: '',
        date: '',
        grade: '85',
        weight: '20',
      },
      0,
    ),
  { courses, grades: [], semesters: [] },
)
const send = vi.fn()
vi.mock('convex/react', () => ({
  useConvexAuth: () => ({ isAuthenticated: true }),
  useQuery: () => data,
  useMutation: (ref: Parameters<typeof getFunctionName>[0]) => (args: unknown) =>
    send(getFunctionName(ref), args),
}))

describe('guest workspaces', () => {
  const key = 'gradeTracker.local.v1'
  let root: Root
  let workspace: ReturnType<typeof useWorkspace>
  function Consumer() {
    workspace = useWorkspace()
    return null
  }
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    root = createRoot(document.createElement('div'))
    act(() =>
      root.render(
        <LocalWorkspace>
          <Consumer />
        </LocalWorkspace>,
      ),
    )
  })
  afterEach(() => {
    act(() => root.unmount())
    localStorage.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('starts empty without writing any guest data', () => {
    expect(workspace.courses).toEqual([])
    expect(workspace.semesters).toEqual([])
    expect(workspace.grades).toEqual([])
    expect(localStorage.getItem(key)).toBeNull()
  })

  it('preserves edits made in another tab even before the storage event arrives', async () => {
    localStorage.setItem(key, JSON.stringify(data))
    await act(async () => {
      await workspace.saveCourse({ name: 'New' })
    })
    expect(workspace.courses).toHaveLength(3)
    expect(JSON.parse(localStorage.getItem(key)!).grades).toEqual(data.grades)
    localStorage.setItem(key, JSON.stringify(data))
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key }))
    })
    expect(workspace.courses).toEqual(data.courses)
  })

  it('retries failed changes on top of newer edits from another tab', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('Storage full')
    })
    await act(async () => {
      await workspace.saveCourse({ name: 'New' })
    })
    expect(workspace.retry).toBeDefined()
    localStorage.setItem(key, JSON.stringify(data))
    act(() => workspace.retry?.())
    expect(workspace.retry).toBeUndefined()
    expect(workspace.courses.map((c) => c.name)).toEqual(['New', 'a', 'b'])
  })
})

describe('cloud grade edits', () => {
  let root: Root
  let workspace: ReturnType<typeof useWorkspace>
  function Consumer() {
    workspace = useWorkspace()
    return null
  }
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.useFakeTimers()
    send.mockReset().mockResolvedValue(null)
    root = createRoot(document.createElement('div'))
    act(() =>
      root.render(
        <CloudWorkspace fallback={null} userId="student">
          <Consumer />
        </CloudWorkspace>,
      ),
    )
  })
  afterEach(() => {
    act(() => root.unmount())
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('coalesces edits without dropping another course’s pending row or target', async () => {
    const [first, second] = data.courses
    const row = gradeToRow(data.grades[0])
    const other = gradeToRow(data.grades.find((g) => g.courseId === second._id)!)
    act(() => {
      workspace.saveRow(first._id, { ...row, grade: '1' })
      workspace.saveRow(first._id, { ...row, grade: '17/20' })
      workspace.setTarget(first._id, 0)
      workspace.saveRow(second._id, { ...other, grade: '70' })
    })
    expect(workspace.grades[0].gradeInput).toBe('17/20')
    expect(workspace.courses[0].targetGrade).toBe(0)
    expect(send).not.toHaveBeenCalled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })
    expect(send).toHaveBeenCalledTimes(3)
    expect(send).toHaveBeenCalledWith(
      'grades:upsertRow',
      expect.objectContaining({ courseId: first._id, grade: 85, gradeInput: '17/20' }),
    )
    expect(send).toHaveBeenCalledWith(
      'grades:upsertRow',
      expect.objectContaining({ courseId: second._id, grade: 70 }),
    )
    expect(send).toHaveBeenCalledWith('courses:updateTargetGrade', {
      id: first._id,
      targetGrade: 0,
    })
    expect(workspace.saving).toBe(false)
  })

  it('keeps a failed edit visible and retries it without repeating successful changes', async () => {
    const row = gradeToRow(data.grades[0])
    send.mockRejectedValueOnce(new Error('unavailable'))
    act(() => {
      workspace.saveRow(data.courses[0]._id, { ...row, grade: 'A' })
      workspace.setTarget(data.courses[1]._id, 88)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })
    expect(workspace.retry).toBeDefined()
    expect(workspace.grades[0].gradeInput).toBe('A')
    act(() => workspace.retry?.())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(send).toHaveBeenCalledTimes(3)
    expect(send.mock.calls[2]).toEqual(send.mock.calls[0])
    expect(workspace.retry).toBeUndefined()
  })

  it('does not recreate a deleted row after its debounce interval', async () => {
    const row = gradeToRow(data.grades[0])
    const courseId = data.courses[0]._id
    act(() => {
      workspace.saveRow(courseId, { ...row, grade: '90' })
      workspace.removeRow(courseId, row.id)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(send).toHaveBeenCalledExactlyOnceWith('grades:removeRow', {
      courseId,
      clientRowId: row.id,
    })
  })
})
