import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { componentToken, semanticColor, space } from '@/shared/styles/tokens'
import { CHART_TOOLTIP_STYLE } from './tooltip'
import { CHART_TONE } from './palette'

export type StackedAreaSeries = {
  dataKey: string
  label: string
  /** A token color (e.g. a platform color); the area is a light fill of it. */
  color: string
  /** The same color as a Tailwind background, for the legend swatch. */
  swatchClassName: string
}

export type StackedAreaDatum = Record<string, string | number | undefined>

export type StackedAreaChartProps = {
  data: readonly StackedAreaDatum[]
  xAxisKey: string
  series: readonly StackedAreaSeries[]
  ariaLabel: string
  /** Key of the previous period's total, drawn as a dashed line; omitted when not compared. */
  previous?: { dataKey: string; label: string }
  valueFormatter?: (value: number) => string
  labelFormatter?: (label: string) => string
}

/** Parts of one total stacked per day (e.g. by platform), with the previous total dashed. */
export function StackedAreaChart({
  data,
  xAxisKey,
  series,
  ariaLabel,
  previous,
  valueFormatter = String,
  labelFormatter = String,
}: StackedAreaChartProps) {
  return (
    <figure className="w-full">
      <div className="h-chart w-full" role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            accessibilityLayer
            data={[...data]}
            margin={{ top: space[2], right: space[3], bottom: 0, left: space[1] }}
          >
            <CartesianGrid stroke={semanticColor.border.subtle} vertical={false} />
            <XAxis
              dataKey={xAxisKey}
              axisLine={false}
              tickLine={false}
              minTickGap={space[6]}
              interval="preserveStartEnd"
              tickFormatter={(value) => labelFormatter(String(value))}
              tick={{ fill: semanticColor.text.tertiary }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={space[12]}
              tickFormatter={(value) => valueFormatter(Number(value))}
              tick={{ fill: semanticColor.text.tertiary }}
            />
            <Tooltip
              formatter={(value, name) => [valueFormatter(Number(value)), String(name)]}
              labelFormatter={(label) => labelFormatter(String(label))}
              {...CHART_TOOLTIP_STYLE}
              cursor={{ stroke: semanticColor.border.DEFAULT }}
            />
            {series.map((item) => (
              <Area
                key={item.dataKey}
                type="monotone"
                dataKey={item.dataKey}
                name={item.label}
                stackId="total"
                stroke={item.color}
                strokeWidth={componentToken.chart.lineWidth}
                fill={item.color}
                fillOpacity={0.14}
                activeDot={{
                  r: componentToken.chart.pointRadius + componentToken.chart.lineWidth,
                  fill: item.color,
                  stroke: semanticColor.bg.surface,
                  strokeWidth: componentToken.chart.lineWidth,
                }}
              />
            ))}
            {previous ? (
              <Line
                type="monotone"
                dataKey={previous.dataKey}
                name={previous.label}
                stroke={CHART_TONE.neutral}
                strokeWidth={componentToken.chart.lineWidth}
                strokeDasharray={componentToken.chart.gridDash}
                dot={false}
                activeDot={false}
              />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-caption text-text-tertiary">
        {series.map((item) => (
          <span key={item.dataKey} className="flex items-center gap-2">
            <span aria-hidden className={`block size-[10px] rounded-sm ${item.swatchClassName}`} />
            {item.label}
          </span>
        ))}
        {previous ? (
          <span className="flex items-center gap-2">
            <span aria-hidden className="block w-5 border-t-2 border-dashed border-neutral-400" />
            {previous.label}
          </span>
        ) : null}
      </div>
    </figure>
  )
}
