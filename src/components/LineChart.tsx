/** Gráfico de linha simples (SVG) com a primeira e a última data no eixo. */
export type ChartPoint = { label: string; value: number }

export function LineChart({
  points,
  unit,
  description,
}: {
  points: ChartPoint[]
  unit: string
  description: string
}) {
  const width = 320
  const height = 150
  const pad = { left: 36, right: 12, top: 14, bottom: 24 }
  const values = points.map((point) => point.value)
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const span = rawMax - rawMin || Math.max(rawMax * 0.2, 1)
  const min = Math.max(0, rawMin - span * 0.15)
  const max = rawMax + span * 0.15

  const x = (index: number) =>
    points.length === 1
      ? (pad.left + width - pad.right) / 2
      : pad.left + (index / (points.length - 1)) * (width - pad.left - pad.right)
  const y = (value: number) => pad.top + (1 - (value - min) / (max - min)) * (height - pad.top - pad.bottom)

  const line = points.map((point, index) => `${x(index)},${y(point.value)}`).join(' ')
  const fmt = (value: number) => `${Math.round(value * 10) / 10}`.replace('.', ',')

  return (
    <svg className="line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description}>
      {[min, (min + max) / 2, max].map((tick, index) => (
        <g key={index}>
          <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} className="chart-grid" />
          <text x={pad.left - 6} y={y(tick) + 3} textAnchor="end" className="chart-label">
            {fmt(tick)}
          </text>
        </g>
      ))}
      {points.length > 1 && (
        <polygon
          points={`${x(0)},${y(min)} ${line} ${x(points.length - 1)},${y(min)}`}
          className="chart-area"
        />
      )}
      {points.length > 1 && <polyline points={line} className="chart-line" fill="none" />}
      {points.map((point, index) => (
        <circle key={index} cx={x(index)} cy={y(point.value)} r={3.5} className="chart-dot">
          <title>{`${point.label}: ${fmt(point.value)} ${unit}`}</title>
        </circle>
      ))}
      <text x={pad.left} y={height - 6} className="chart-label">
        {points[0].label}
      </text>
      {points.length > 1 && (
        <text x={width - pad.right} y={height - 6} textAnchor="end" className="chart-label">
          {points[points.length - 1].label}
        </text>
      )}
    </svg>
  )
}
