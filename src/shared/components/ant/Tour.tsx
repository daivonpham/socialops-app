import type { ReactNode } from 'react'
import { Tour as AntTour } from 'antd'
import { radius, zIndex } from '@/shared/styles/tokens'
import type { TourProps, TourStep } from '@/shared/ui/primitives/Tour'
import { Button } from './Button'

/** How far the lit-up area reaches past the element, and its corners (design.md §8). */
const SPOTLIGHT_GAP = { offset: 6, radius: radius.lg }

function StepHeading({ step, eyebrow }: { step: TourStep; eyebrow?: ReactNode }) {
  if (!step.target) {
    return (
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        {step.icon ? (
          <span className="flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-icon-lg text-brand-700">
            {step.icon}
          </span>
        ) : null}
        <span className="text-heading-3 text-text-primary">{step.title}</span>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-3 pe-8">
      {step.icon ? (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-icon-md text-brand-700">
          {step.icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-col">
        {eyebrow ? <span className="text-label-sm text-text-tertiary">{eyebrow}</span> : null}
        <span className="text-heading-4 text-text-primary">{step.title}</span>
      </span>
    </div>
  )
}

/** Ant adapter for a step-by-step tour that points at parts of the screen. */
export function Tour({
  open,
  steps,
  current,
  onChange,
  onClose,
  onFinish,
  skipLabel,
  stepLabel,
  finishLabel,
}: TourProps) {
  const centred = !steps[current]?.target
  const pointing = steps.filter((step) => step.target)
  const pointingIndex = pointing.indexOf(steps[current])

  return (
    <AntTour
      open={open}
      current={current}
      onChange={onChange}
      onClose={onClose}
      onFinish={onFinish}
      zIndex={zIndex.modal}
      gap={SPOTLIGHT_GAP}
      // The class reaches the card, the mask and the lit-up area alike.
      rootClassName={centred ? 'app-tour app-tour--centred' : 'app-tour'}
      steps={steps.map((step, index) => ({
        // Ant types the getter as returning an element; it already falls back to the centre on null.
        target: (step.target ?? null) as (() => HTMLElement) | null,
        title: (
          <StepHeading
            step={step}
            eyebrow={
              step.target && stepLabel ? stepLabel(pointingIndex + 1, pointing.length) : undefined
            }
          />
        ),
        description: step.description,
        placement: step.placement,
        nextButtonProps:
          index === steps.length - 1 && finishLabel ? { children: finishLabel } : undefined,
      }))}
      indicatorsRender={(index, total) => (
        <span
          aria-hidden
          className="block h-1 w-20 overflow-hidden rounded-pill bg-bg-surface-muted"
        >
          <span
            className="block h-full rounded-pill bg-action-primary transition-[width] duration-base"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </span>
      )}
      actionsRender={(actions, { current: index, total }) =>
        skipLabel && index < total - 1 ? (
          <>
            <Button variant="ghost" size="sm" onClick={onClose}>
              {skipLabel}
            </Button>
            {actions}
          </>
        ) : (
          actions
        )
      }
    />
  )
}
