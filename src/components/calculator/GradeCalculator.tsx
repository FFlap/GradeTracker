import { useState } from 'react'
import { Lightbulb, SlidersHorizontal, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PercentInput } from '@/components/ui/input'
import { Unavailable } from '@/components/ui/surfaces'
import { Gauge } from './Charts'
import { GradeTable } from './GradeTable'
import {
  calculateGradeResult,
  sanitizeNumberInput,
  type GradeRow,
  type LetterGradeThreshold,
} from './types'

export interface GradeSheet {
  id: string
  name: string
  rows: GradeRow[]
  targetGrade: number
  thresholds?: LetterGradeThreshold[]
  onEditScale: () => void
  changeTarget: (value: number) => void
  changeRow: (row: GradeRow) => void
  deleteRow: (id: string) => void
}

export function GradeCalculator(sheet: GradeSheet) {
  const { rows, targetGrade, thresholds, changeTarget, onEditScale } = sheet
  const [draft, setDraft] = useState<string | null>(null)
  const target = draft ?? String(targetGrade)
  const invalid = !target || !Number.isFinite(Number(target)) || Number(target) > 100
  const result = calculateGradeResult(rows, Number(target), thresholds)
  const average = result?.averageOnCompletedWork
  const needed = result?.neededGrade
  const remaining = result && Number(result.remainingWeight.toFixed(3))

  function guidance() {
    if (invalid) return 'Enter a target between 0 and 100%.'
    if (!result) return 'Enter a grade and its weight to see what you need on the remaining work.'
    if (remaining !== null && remaining < 0)
      return 'Graded weights exceed 100%. Review your weights.'
    if (!remaining || needed == null)
      return result.averageOnCompletedWork >= Number(target)
        ? 'Target reached.'
        : 'All work is graded. Your average is below the target.'
    if (needed <= 0) return 'You’ve earned enough points to reach your target.'
    return (
      <>
        You need <b>{(Math.ceil(needed * 10 - 1e-9) / 10).toFixed(1)}%</b> on the remaining{' '}
        <b>{remaining}%</b>.{needed > 100 && ' This requires extra credit.'}
      </>
    )
  }
  return (
    <div className="columns grade-layout animate-enter">
      <GradeTable {...sheet} />
      <aside className="panel summary" aria-label="Grade overview">
        <div className="between">
          <h2>Grade overview</h2>
          <Button
            variant="ghost"
            size="icon-sm"
            className="-mr-2"
            aria-label="Edit grade scale"
            title="Edit grade scale"
            onClick={onEditScale}
          >
            <SlidersHorizontal className="size-4" />
          </Button>
        </div>
        <div className="summary-data">
          <Gauge
            ratio={average == null ? null : average / 100}
            value={average == null ? null : average.toFixed(1) + '%'}
            label="Current grade"
          />
          <dl className="metric-list">
            <div>
              <dt>Letter grade</dt>
              <dd>{result?.averageOnCompletedWorkLetter ?? <Unavailable />}</dd>
            </div>
            <div>
              <dt>Graded weight</dt>
              <dd>{Number((result?.totalWeight ?? 0).toFixed(3))}%</dd>
            </div>
            <div>
              <dt>Points earned</dt>
              <dd>
                {result ? (
                  <>
                    {result.overallCoursePercentSoFar.toFixed(1)}{' '}
                    <span className="font-normal text-muted-foreground">/ 100</span>
                  </>
                ) : (
                  <Unavailable />
                )}
              </dd>
            </div>
          </dl>
        </div>
        <div className="target stack">
          <label className="between font-semibold">
            <span className="cluster">
              <Target className="size-4 text-primary" />
              Target grade
            </span>
            <PercentInput
              className="w-20"
              value={target}
              aria-label="Target grade"
              aria-invalid={invalid}
              onBlur={() => {
                if (!invalid) setDraft(null)
              }}
              onChange={(event) => {
                const value = sanitizeNumberInput(event.target.value)
                setDraft(value)
                if (value && Number(value) <= 100) changeTarget(Number(value))
              }}
            />
          </label>
          <div className="notice" aria-live="polite">
            <Lightbulb className="mt-0.5 size-4 text-primary" />
            <p>{guidance()}</p>
          </div>
        </div>
      </aside>
    </div>
  )
}
