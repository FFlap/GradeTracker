import { createFileRoute } from '@tanstack/react-router'
import { FinalGradeCalculator } from '@/components/calculator/FinalGradeCalculator'

export const Route = createFileRoute('/final-exam')({ component: FinalGradeCalculator })
