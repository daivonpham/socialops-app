/** Instagram leaves out figures it cannot give: they show as "—", never as zero. */
export function orDash(value: number | null | undefined, format: (value: number) => string) {
  return value === null || value === undefined ? '—' : format(value)
}

/** The total of the known days; null when no day has a figure. */
export function sumKnown(values: ReadonlyArray<number | null>): number | null {
  const known = values.filter((value): value is number => value !== null)
  return known.length ? known.reduce((sum, value) => sum + value, 0) : null
}
