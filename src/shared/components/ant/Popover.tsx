import { Popover as AntPopover } from 'antd'
import {
  cloneElement,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactElement,
} from 'react'
import type { PopoverProps } from '@/shared/ui/primitives/Popover'
import { PopupSurface } from './PopupSurface'

/** Ant adapter for arbitrary, domain-agnostic popover content. */
export function Popover({
  content,
  placement = 'bottomRight',
  open,
  onOpenChange,
  children,
}: PopoverProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = open ?? internalOpen
  const antRef = useRef<ComponentRef<typeof AntPopover>>(null)
  const changeOpen = (nextOpen: boolean) => {
    if (open === undefined) setInternalOpen(nextOpen)
    onOpenChange?.(nextOpen)
  }
  const close = useRef(() => {})
  useEffect(() => {
    close.current = () => changeOpen(false)
  })

  // Ant closes a clicked popover only on a click outside; Escape closes it here. Caught first, so a
  // dialog the popover sits in stays open.
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      const trigger = antRef.current?.nativeElement
      const dialog = document.activeElement?.closest('[role="dialog"]')
      // A dialog opened on top of the popover takes the key itself.
      if (dialog && trigger && !dialog.contains(trigger)) return
      event.stopPropagation()
      close.current()
      trigger?.focus()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [isOpen])

  const triggerElement = children as ReactElement<{ className?: string }>
  const trigger = cloneElement(triggerElement, {
    className: `${triggerElement.props.className ?? ''} ${isOpen ? 'control-active' : ''}`.trim(),
  })

  return (
    <AntPopover
      ref={antRef}
      trigger={['click']}
      placement={placement}
      open={isOpen}
      onOpenChange={changeOpen}
      arrow={false}
      styles={{ body: { padding: 0, background: 'transparent', boxShadow: 'none' } }}
      content={<PopupSurface placement={placement}>{content}</PopupSurface>}
    >
      {trigger}
    </AntPopover>
  )
}
