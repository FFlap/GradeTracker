import type { Id } from '../../../convex/_generated/dataModel'

export type LetterGradeThreshold = { min: number; letter: string }

export interface GradeRow {
  id: string
  assignment: string
  date: string
  grade: string
  weight: string
}

export function hasAssignmentData(row: GradeRow) {
  return Boolean(row.assignment.trim() || row.date || row.grade || row.weight)
}

export interface CalculationResult {
  averageOnCompletedWork: number
  averageOnCompletedWorkLetter: string
  overallCoursePercentSoFar: number
  overallCoursePercentSoFarLetter: string
  totalWeight: number
  remainingWeight: number
  neededGrade: number | null
}

export interface Course {
  _id: Id<'courses'>
  userId: string
  semesterId?: Id<'semesters'>
  name: string
  credits?: number
  targetGrade?: number
  letterGradeThresholds?: LetterGradeThreshold[]
  createdAt: number
}

export interface Grade {
  _id: Id<'grades'>
  userId: string
  courseId?: Id<'courses'>
  clientRowId?: string
  assignmentName?: string
  dueDate?: string
  gradeInput?: string
  grade: number
  weightInput?: string
  weight: number
  createdAt: number
}

export function gradeToRow(grade: Grade): GradeRow {
  return {
    id: String(grade.clientRowId ?? grade._id),
    assignment: grade.assignmentName ?? '',
    date: grade.dueDate ?? '',
    grade: grade.gradeInput ?? String(grade.grade ?? ''),
    weight: grade.weightInput ?? String(grade.weight ?? ''),
  }
}

export interface Semester {
  _id: Id<'semesters'>
  userId: string
  name: string
  status: 'in_progress' | 'completed'
  isCurrent: boolean
  createdAt: number
}

const LETTER_GRADES: Record<string, number> = {
  'A+': 97,
  'A': 93,
  'A-': 90,
  'B+': 87,
  'B': 83,
  'B-': 80,
  'C+': 77,
  'C': 73,
  'C-': 70,
  'D+': 67,
  'D': 63,
  'D-': 60,
  'F': 50,
}

export const LETTER_GRADE_THRESHOLDS = [
  { min: 97, letter: 'A+' },
  { min: 93, letter: 'A' },
  { min: 90, letter: 'A-' },
  { min: 87, letter: 'B+' },
  { min: 83, letter: 'B' },
  { min: 80, letter: 'B-' },
  { min: 77, letter: 'C+' },
  { min: 73, letter: 'C' },
  { min: 70, letter: 'C-' },
  { min: 67, letter: 'D+' },
  { min: 63, letter: 'D' },
  { min: 60, letter: 'D-' },
  { min: 0, letter: 'F' },
]

function letterToPercentage(letter: string): number | null {
  const upperLetter = letter.toUpperCase().trim()
  return LETTER_GRADES[upperLetter] ?? null
}

export function sanitizeGradeInput(input: string): string {
  const raw = input.toUpperCase().replace(/[^0-9A-F+\-./%\s]/g, '')
  const trimmed = raw.trimStart()
  const first = trimmed[0]

  if (first && /[A-F]/.test(first)) {
    const firstIndex = raw.indexOf(first)
    const sign = raw.slice(firstIndex + 1).match(/[+-]/)?.[0] ?? ''
    return `${first}${sign}`
  }

  const numeric = raw.replace(/[A-F+\-\s]/g, '')
  let sanitized = ''
  let hasSlash = false
  let hasPercent = false
  let hasDecimalInSegment = false

  for (const char of numeric) {
    if (hasPercent) continue

    if (/\d/.test(char)) {
      sanitized += char
      continue
    }

    if (char === '.' && !hasDecimalInSegment) {
      sanitized += char
      hasDecimalInSegment = true
      continue
    }

    if (char === '/' && !hasSlash && /\d$/.test(sanitized)) {
      sanitized += char
      hasSlash = true
      hasDecimalInSegment = false
      continue
    }

    if (char === '%' && !hasSlash) {
      sanitized += char
      hasPercent = true
    }
  }

  return sanitized
}

export function sanitizeNumberInput(input: string): string {
  let sanitized = ''
  let hasDecimal = false

  for (const char of input) {
    if (/\d/.test(char)) {
      sanitized += char
      continue
    }

    if (char === '.' && !hasDecimal) {
      sanitized += char
      hasDecimal = true
    }
  }

  return sanitized
}

export function parseGradeInput(input: string): number | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  const letterValue = letterToPercentage(trimmed)
  if (letterValue !== null) {
    return letterValue
  }

  const fractionMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/)
  if (fractionMatch) {
    const earned = Number.parseFloat(fractionMatch[1]!)
    const total = Number.parseFloat(fractionMatch[2]!)
    if (!Number.isFinite(earned) || !Number.isFinite(total) || total === 0) {
      return null
    }
    return (earned / total) * 100
  }

  if (!/^(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(trimmed)) {
    return null
  }

  const numeric = Number.parseFloat(trimmed.replace(/%$/, ''))
  return Number.isFinite(numeric) ? numeric : null
}

export function getGradeInputError(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  if (trimmed.includes('/')) {
    const parts = trimmed.split('/')
    if (
      parts.length !== 2 ||
      parts[0]!.trim().length === 0 ||
      parts[1]!.trim().length === 0
    ) {
      return 'Fractions need a number on both sides of /.'
    }
  }

  if (parseGradeInput(trimmed) === null) {
    return 'Enter a percentage, a points fraction, or a letter grade.'
  }

  return null
}

function parseWeightInput(input: string): number | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  const numeric = Number.parseFloat(trimmed.replace(/%$/, ''))
  return Number.isFinite(numeric) ? numeric : null
}

export function formatGradeInputForDisplay(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return ''

  if (trimmed.includes('/') || trimmed.includes('%')) {
    return trimmed
  }

  if (letterToPercentage(trimmed) !== null) {
    return trimmed.toUpperCase()
  }

  return `${trimmed}%`
}

export function percentageToLetter(
  percent: number,
  thresholds: LetterGradeThreshold[] = LETTER_GRADE_THRESHOLDS
): string {
  for (const threshold of thresholds) {
    if (percent >= threshold.min) {
      return threshold.letter
    }
  }
  return 'F'
}

export function calculateWeightedAverage(
  rows: GradeRow[]
): { average: number; totalWeight: number; weightedSum: number } | null {
  let totalWeightedScore = 0
  let totalWeight = 0

  for (const row of rows) {
    const weight = parseWeightInput(row.weight)
    const gradeValue = parseGradeInput(row.grade)
    if (weight === null || weight <= 0 || gradeValue === null) continue

    totalWeightedScore += gradeValue * weight
    totalWeight += weight
  }

  if (totalWeight === 0) return null

  return {
    average: totalWeightedScore / totalWeight,
    totalWeight,
    weightedSum: totalWeightedScore,
  }
}

export function calculateGradeResult(
  rows: GradeRow[],
  targetGrade: number,
  thresholds?: LetterGradeThreshold[]
): CalculationResult | null {
  const calcResult = calculateWeightedAverage(rows)
  if (!calcResult) {
    return null
  }

  const remainingWeight = 100 - calcResult.totalWeight
  const neededGrade =
    remainingWeight > 0
      ? calculateNeededGrade(calcResult.average, calcResult.totalWeight, targetGrade)
      : null
  const averageOnCompletedWork = calcResult.average
  const overallCoursePercentSoFar = calcResult.weightedSum / 100

  return {
    averageOnCompletedWork,
    averageOnCompletedWorkLetter: percentageToLetter(averageOnCompletedWork, thresholds),
    overallCoursePercentSoFar,
    overallCoursePercentSoFarLetter: percentageToLetter(
      overallCoursePercentSoFar,
      thresholds
    ),
    totalWeight: calcResult.totalWeight,
    remainingWeight,
    neededGrade,
  }
}

export function calculateNeededGrade(
  currentAverage: number,
  currentWeight: number,
  targetGrade: number
): number | null {
  const remainingWeight = 100 - currentWeight
  if (remainingWeight <= 0) return null

  // (currentAverage * currentWeight + neededGrade * remainingWeight) / 100 = targetGrade
  // neededGrade = (targetGrade * 100 - currentAverage * currentWeight) / remainingWeight
  const needed = (targetGrade * 100 - currentAverage * currentWeight) / remainingWeight

  return needed
}
