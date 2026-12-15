import type { ChangeEvent, InputHTMLAttributes, Ref } from 'react'
import { DatePicker as AntDatePicker } from 'antd'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { getDatePickerFormat } from '@/shared/i18n'
import type { DateRangePickerProps } from '@/shared/ui/primitives/DateRangePicker'

const { RangePicker } = AntDatePicker

/**
 * The slashes a typed day needs, where they can go in without moving the caret: eight digits
 * become `12/12/2026`, and two digits, then two more, typed at the end get their slash. Day and
 * month take two digits in every format the app shows, so this holds for `MM/DD/YYYY` too.
 */
export function withDateSlashes(text: string, typedAtEnd: boolean): string {
  const digits = /^(\d{2})(\d{2})(\d{4})$/.exec(text)
  if (digits) return `${digits[1]}/${digits[2]}/${digits[3]}`
  if (typedAtEnd && /^\d{2}(\/\d{2})?$/.test(text)) return `${text}/`
  return text
}

/**
 * The picker's own text field, adding the slashes as the day is typed. The picker reads one
 * format only, so a day is taken once it is whole and the text is never rewritten under the caret.
 */
function DateTextInput({
  onChange,
  ref,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return (
    <input
      ref={ref}
      {...props}
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        const input = event.target
        const inserted = (event.nativeEvent as InputEvent).inputType?.startsWith('insert')
        const typedAtEnd = Boolean(inserted) && input.selectionStart === input.value.length
        const next = withDateSlashes(input.value, typedAtEnd)
        // Only grows the text at its end, where the caret already is.
        if (next !== input.value) input.value = next
        onChange?.(event)
      }}
    />
  )
}

export function DateRangePicker({
  value,
  presets,
  onChange,
  maxDate,
  maxDays,
  ...props
}: DateRangePickerProps) {
  const { i18n } = useTranslation()

  return (
    <RangePicker
      {...props}
      value={value ? [dayjs(value[0]), dayjs(value[1])] : null}
      presets={presets?.map((preset) => ({
        label: preset.label,
        value: [dayjs(preset.value[0]), dayjs(preset.value[1])],
      }))}
      // Days can be typed as plain text; the slashes come in on their own.
      format={getDatePickerFormat(i18n.resolvedLanguage)}
      components={{ input: DateTextInput }}
      allowClear={false}
      disabledDate={(date, info) => {
        if (maxDate && date.isAfter(maxDate, 'day')) return true
        // Counted from the day picked first, both ways, the two days included.
        if (maxDays && info.from) return Math.abs(date.diff(info.from, 'day')) >= maxDays
        return false
      }}
      popupClassName="app-date-range-picker-popup"
      onChange={(dates) =>
        onChange?.(
          dates?.[0] && dates[1]
            ? [dates[0].format('YYYY-MM-DD'), dates[1].format('YYYY-MM-DD')]
            : null,
        )
      }
    />
  )
}
