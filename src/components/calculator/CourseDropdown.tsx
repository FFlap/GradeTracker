import { useEffect, useId, useRef, useState } from 'react'
import { BookOpen, Check, ChevronsUpDown, FilePenLine, Plus, Save, Search } from 'lucide-react'
import { CourseIcon } from '@/components/Icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Course } from './types'

interface CourseDropdownProps {
  courses: Course[]
  selectedCourseId: Course['_id'] | null
  onSelectCourse: (courseId: Course['_id'] | null) => void
  onAddCourse?: (name: string) => void
  savingDraft?: boolean
  draftAction?: { label: string; onSelect: () => void }
  disabled?: boolean
  allowClear?: boolean
  detail?: (course: Course) => string
  placeholder: string
}

export function CourseDropdown({
  courses,
  selectedCourseId,
  onSelectCourse,
  onAddCourse,
  savingDraft,
  draftAction,
  disabled,
  allowClear = true,
  detail,
  placeholder,
}: CourseDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const focusSearch = useRef(true)
  const listId = useId()
  const nameId = useId()
  const selectedCourse = courses.find((course) => course._id === selectedCourseId)
  const namingCourse = !!onAddCourse && !courses.length
  const FieldIcon = namingCourse ? BookOpen : Search
  const search = query.trim()
  const filteredCourses = courses.filter((course) =>
    course.name.toLowerCase().includes(search.toLowerCase()),
  )
  const options = allowClear ? [null, ...filteredCourses] : filteredCourses
  const currentIndex = Math.min(activeIndex, options.length - 1)

  useEffect(() => {
    if (!isOpen) return
    if (focusSearch.current) searchRef.current?.focus()

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  useEffect(() => {
    if (isOpen && currentIndex >= 0) {
      document.getElementById(`${listId}-${currentIndex}`)?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [isOpen, listId, currentIndex])

  const openDropdown = (touch = false) => {
    // Keep the on-screen keyboard out of the way until the user taps Search.
    focusSearch.current = !touch
    setQuery('')
    const selectedIndex = selectedCourse ? courses.indexOf(selectedCourse) + Number(allowClear) : 0
    setActiveIndex(selectedIndex)
    setIsOpen(true)
  }

  const closeDropdown = () => {
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  const selectCourse = (courseId: Course['_id'] | null) => {
    closeDropdown()
    onSelectCourse(courseId)
  }

  const addCourse = () => {
    closeDropdown()
    onAddCourse?.(search)
  }

  return (
    <div
      ref={containerRef}
      className="relative min-w-0 flex-1"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsOpen(false)
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          event.preventDefault()
          closeDropdown()
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label="Select course"
        aria-describedby={nameId}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        onClick={(event) => {
          if (isOpen) setIsOpen(false)
          else openDropdown(event.detail > 0 && window.matchMedia?.('(pointer: coarse)').matches)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            openDropdown()
          }
        }}
        className="control select-trigger"
      >
        {selectedCourse && <CourseIcon course={selectedCourse} />}
        {!selectedCourse && onAddCourse && (
          <span className="subject-icon" aria-hidden="true">
            <BookOpen />
          </span>
        )}
        <span id={nameId} className="flex-1 truncate">
          {selectedCourse?.name ?? placeholder}
        </span>
        <ChevronsUpDown className="icon" aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="popup course-options absolute top-full mt-1.5 animate-enter">
          <div className="relative mb-1 border-b pb-1">
            <FieldIcon
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-[calc(50%-2px)] size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchRef}
              role="combobox"
              aria-label={namingCourse ? 'Course name' : 'Search courses'}
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={currentIndex >= 0 ? `${listId}-${currentIndex}` : undefined}
              placeholder={namingCourse ? 'Course name…' : 'Search courses…'}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(Number(allowClear))
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  if (currentIndex >= 0) selectCourse(options[currentIndex]?._id ?? null)
                  else if (onAddCourse && search) addCourse()
                } else if (
                  options.length &&
                  (event.key === 'ArrowDown' || event.key === 'ArrowUp')
                ) {
                  event.preventDefault()
                  const direction = event.key === 'ArrowDown' ? 1 : -1
                  setActiveIndex((currentIndex + direction + options.length) % options.length)
                }
              }}
              className="h-9 border-0 pl-9 shadow-none focus:ring-0"
            />
          </div>
          <div
            id={listId}
            role="listbox"
            aria-label="Courses"
            className="max-h-64 overflow-y-auto overscroll-contain"
          >
            {options.map((option, index) => (
              <div
                key={option?._id ?? 'none'}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={selectedCourseId === (option?._id ?? null)}
                onPointerMove={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectCourse(option?._id ?? null)}
                data-active={currentIndex === index}
                className="course-option"
              >
                {option && <CourseIcon course={option} />}
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {option?.name ?? 'No course selected'}
                </span>
                {option && detail && (
                  <span className="meta whitespace-nowrap tabular-nums">{detail(option)}</span>
                )}
                <span className="size-4 shrink-0">
                  {selectedCourseId === (option?._id ?? null) && (
                    <Check aria-hidden="true" className="size-4" />
                  )}
                </span>
              </div>
            ))}
          </div>
          {!namingCourse && filteredCourses.length === 0 && (
            <p role="status" className="px-3 py-2 text-sm text-muted-foreground">
              {search ? 'No courses found.' : 'No courses yet.'}
            </p>
          )}
          {onAddCourse && (
            <div className={namingCourse ? undefined : 'mt-1 border-t pt-1'}>
              {draftAction && !search && (
                <Button
                  variant="ghost"
                  className="course-action"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    closeDropdown()
                    draftAction.onSelect()
                  }}
                >
                  <FilePenLine aria-hidden="true" />
                  {draftAction.label}
                </Button>
              )}
              <Button
                variant="ghost"
                className="course-action"
                aria-haspopup="dialog"
                onMouseDown={(event) => event.preventDefault()}
                onClick={addCourse}
              >
                {savingDraft ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />}
                <span className="truncate">
                  {savingDraft ? 'Save as course' : search ? `Add “${search}”` : 'Add course'}
                </span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
