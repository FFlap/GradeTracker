import {
  Atom,
  BookOpen,
  Brain,
  ChartNoAxesColumn,
  CodeXml,
  FlaskConical,
  Globe2,
  Leaf,
  Music,
  Palette,
  PenLine,
} from 'lucide-react'

function FunctionIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 20.5c3.2 1 4.7-.7 5.2-3.5l2-10c.55-2.8 2.3-4.5 5.4-3.5M5.8 10h7M14 12l6.5 7m.5-7-8 7" />
    </svg>
  )
}

function subjectFor(name: string) {
  if (/math|calc|algebra|stat|geometry/i.test(name)) return <FunctionIcon />
  if (/computer|program|code|software|\bcs/i.test(name)) return <CodeXml />
  if (/phys|mechanic|astro/i.test(name)) return <Atom />
  if (/psych|neuro/i.test(name)) return <Brain />
  if (/chem|lab/i.test(name)) return <FlaskConical />
  if (/bio|environ/i.test(name)) return <Leaf />
  if (/history|geo|world/i.test(name)) return <Globe2 />
  if (/english|writ|literature/i.test(name)) return <PenLine />
  if (/econ|business|financ/i.test(name)) return <ChartNoAxesColumn />
  if (/music/i.test(name)) return <Music />
  if (/design|art/i.test(name)) return <Palette />
  return <BookOpen />
}

export function CourseIcon({ course }: { course: { name: string; _id: string } }) {
  return (
    <span className="subject-icon" aria-hidden="true">
      {subjectFor(course.name)}
    </span>
  )
}
