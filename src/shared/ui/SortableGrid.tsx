import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export type SortableGridProps<T> = {
  items: readonly T[]
  getId: (item: T) => string
  /** A short name of an item, read out while it is moved with the keyboard. */
  getLabel: (item: T) => string
  renderItem: (item: T) => ReactNode
  /** The items in their new order. */
  onReorder: (items: T[]) => void
  className?: string
  disabled?: boolean
}

/** Mouse and touch move an item only after a small drag, so taps and clicks inside it still work. */
const DRAG_DISTANCE_PX = 6
const TOUCH_DELAY_MS = 200
const TOUCH_TOLERANCE_PX = 6

function SortableItem({
  id,
  disabled,
  children,
}: {
  id: string
  disabled: boolean
  children: ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled })
  return (
    <div
      ref={(node) => {
        setNodeRef(node)
        // Keys pressed on a button inside, such as Space on "remove", must not pick the item up.
        setActivatorNodeRef(node)
      }}
      // With nothing to put in order this is a plain box: marked as a disabled button, it would
      // make assistive technology call the working buttons inside it disabled too.
      {...(disabled ? {} : { ...attributes, ...listeners })}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`min-w-0 rounded-xl focus-visible:focus-ring ${
        disabled ? '' : 'cursor-grab touch-manipulation active:cursor-grabbing'
      } ${isDragging ? 'relative z-sticky opacity-80 shadow-lg' : ''}`}
    >
      {children}
    </div>
  )
}

/**
 * A grid whose items are put in order by dragging, with the mouse, a finger (after a short press),
 * or the keyboard (space to pick up, arrows to move, space to drop).
 */
export function SortableGrid<T>({
  items,
  getId,
  getLabel,
  renderItem,
  onReorder,
  className,
  disabled = false,
}: SortableGridProps<T>) {
  const { t } = useTranslation('common')
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: DRAG_DISTANCE_PX } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: TOUCH_DELAY_MS, tolerance: TOUCH_TOLERANCE_PX },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = items.map(getId)
  const labelOf = (id: string | number): string => {
    const item = items.find((candidate) => getId(candidate) === String(id))
    return item ? getLabel(item) : ''
  }
  const positionOf = (id: string | number | undefined): number =>
    id === undefined ? 0 : ids.indexOf(String(id)) + 1

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = ids.indexOf(String(active.id))
    const to = ids.indexOf(String(over.id))
    if (from < 0 || to < 0) return
    const next = [...items]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved!)
    onReorder(next)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: t('sortable.instructions') },
        announcements: {
          onDragStart: ({ active }) => t('sortable.picked', { name: labelOf(active.id) }),
          onDragOver: ({ active, over }) =>
            over
              ? t('sortable.moved', {
                  name: labelOf(active.id),
                  position: positionOf(over.id),
                  total: ids.length,
                })
              : undefined,
          onDragEnd: ({ active, over }) =>
            t('sortable.dropped', {
              name: labelOf(active.id),
              position: positionOf(over?.id ?? active.id),
              total: ids.length,
            }),
          onDragCancel: ({ active }) => t('sortable.cancelled', { name: labelOf(active.id) }),
        },
      }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy} disabled={disabled}>
        <div className={className}>
          {items.map((item) => (
            <SortableItem key={getId(item)} id={getId(item)} disabled={disabled}>
              {renderItem(item)}
            </SortableItem>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
