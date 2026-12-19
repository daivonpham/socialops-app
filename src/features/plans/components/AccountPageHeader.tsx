import { useNavigate } from 'react-router-dom'
import { Button, IconArrowLeft } from '@/shared/ui'

/** The title of a screen one step inside the Account area, with the way back. */
export function AccountPageHeader({
  title,
  description,
  back,
  backLabel,
}: {
  title: string
  description?: string
  back: string
  backLabel: string
}) {
  const navigate = useNavigate()
  return (
    <header className="flex items-start gap-3">
      <Button
        variant="ghost"
        icon={<IconArrowLeft aria-hidden />}
        aria-label={backLabel}
        title={backLabel}
        onClick={() => navigate(back)}
      />
      <div className="min-w-0">
        <h1 className="text-heading-2 font-semibold text-text-primary">{title}</h1>
        {description ? <p className="mt-1 text-body-md text-text-tertiary">{description}</p> : null}
      </div>
    </header>
  )
}
