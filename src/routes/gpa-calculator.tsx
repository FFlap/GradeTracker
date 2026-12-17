import { createFileRoute } from '@tanstack/react-router'
import { GPACalculator } from '@/components/calculator/GPACalculator'

export const Route = createFileRoute('/gpa-calculator')({ component: GPACalculator })
