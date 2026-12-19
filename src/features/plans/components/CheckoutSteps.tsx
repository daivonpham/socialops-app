import { useTranslation } from 'react-i18next'
import { IconCheck } from '@/shared/ui'

const STEPS = ['confirm', 'pay', 'done'] as const

/**
 * Where someone is in buying a plan. `current` is the step under way; past it, steps are ticked.
 * `STEPS.length` ticks them all.
 */
export function CheckoutSteps({ current }: { current: number }) {
  const { t } = useTranslation('plans')
  return (
    <ol className="mx-auto grid w-full max-w-3xl grid-cols-3" aria-label={t('steps.label')}>
      {STEPS.map((step, index) => {
        const done = index < current
        const active = index === current
        return (
          <li
            key={step}
            className="relative flex flex-col items-center px-2 text-center"
            aria-current={active ? 'step' : undefined}
          >
            {/* The line to the next step, from this circle's centre to the next one's. */}
            {index < STEPS.length - 1 ? (
              <span
                aria-hidden
                className={`absolute top-3 left-1/2 h-[2px] w-full -translate-y-1/2 ${index < current ? 'bg-action-primary' : 'bg-border-subtle'}`}
              />
            ) : null}
            <span
              aria-hidden
              className={
                'relative flex size-6 items-center justify-center rounded-full ' +
                (done
                  ? 'bg-action-primary text-caption text-text-inverse'
                  : active
                    ? 'bg-action-primary ring-2 ring-brand-200 ring-offset-2 ring-offset-bg-page'
                    : 'border-2 border-border bg-bg-surface')
              }
            >
              {done ? (
                <IconCheck />
              ) : (
                <span
                  className={`size-2 rounded-full ${active ? 'bg-bg-surface' : 'bg-neutral-400'}`}
                />
              )}
            </span>
            <span
              className={`mt-2 text-label-md ${active ? 'text-brand-700' : 'text-text-primary'}`}
            >
              {t(`steps.${step}`)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
