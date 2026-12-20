import { useId } from 'react'
import { Unavailable } from '@/components/ui/surfaces'

export function Gauge({
  ratio,
  value,
  label,
}: {
  ratio: number | null
  value: string | null
  label: string
}) {
  const id = useId()
  const percent = Math.min(100, Math.max(0, (ratio ?? 0) * 100))
  return (
    <div className="gauge">
      <svg viewBox="0 0 248 136" aria-hidden="true">
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="8" y1="124" x2="240" y2="70">
            <stop stopColor="var(--color-gauge-start)" />
            <stop offset="1" stopColor="var(--color-gauge-end)" />
          </linearGradient>
        </defs>
        <g strokeWidth="17" fill="none" strokeLinecap="round">
          <path d="M10 124a114 114 0 0 1 228 0" stroke="var(--color-track)" />
          {percent > 0 && (
            <path
              className="gauge-arc"
              d="M10 124a114 114 0 0 1 228 0"
              stroke={'url(#' + id + ')'}
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - percent}
            />
          )}
        </g>
        {Array.from({ length: 41 }, (_, i) => (
          <path
            key={i}
            d={i % 5 === 0 ? 'M26 124h8' : 'M26 124h4'}
            transform={'rotate(' + i * 4.5 + ' 124 124)'}
            stroke="var(--color-edge)"
            strokeWidth="1.5"
          />
        ))}
        {percent > 0 && (
          <circle
            className="gauge-tip"
            cx="10"
            cy="124"
            r="4"
            fill="var(--color-card)"
            style={{ transform: 'rotate(' + percent * 1.8 + 'deg)' }}
          />
        )}
      </svg>
      <div>
        <strong>{value ?? <Unavailable />}</strong>
        <span className="meta">{label}</span>
      </div>
    </div>
  )
}
