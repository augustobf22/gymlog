import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ReactNode } from 'react'

const PT_BR = {
  screenReaderInstructions: {
    draggable:
      'Para reordenar, aperte espaço, use as setas para cima e para baixo e aperte espaço de novo para soltar. Esc cancela.',
  },
  announcements: {
    onDragStart: () => 'Item levantado.',
    onDragOver: () => undefined,
    onDragEnd: () => 'Item solto.',
    onDragCancel: () => 'Reordenação cancelada.',
  },
}

function Item<T extends { id: string }>({
  item,
  index,
  tag,
  className,
  render,
}: {
  item: T
  index: number
  tag: 'li' | 'div'
  className?: string
  render: (item: T, index: number, handle: ReactNode) => ReactNode
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id })
  const Tag = tag
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      className="drag-handle"
      aria-label="Arrastar para reordenar"
      {...attributes}
      {...listeners}
    >
      <span aria-hidden="true">⠿</span>
    </button>
  )
  return (
    <Tag
      ref={setNodeRef}
      className={`${className ?? ''}${isDragging ? ' dragging' : ''}`.trim() || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {render(item, index, handle)}
    </Tag>
  )
}

/**
 * Lista que reordena por arrastar (toque, mouse ou teclado) pela alça `handle`.
 * `onMove(de, para)` recebe os índices; quem chama atualiza a lista.
 */
export function SortableList<T extends { id: string }>({
  items,
  onMove,
  render,
  as = 'div',
  className,
  itemClassName,
}: {
  items: T[]
  onMove: (from: number, to: number) => void
  render: (item: T, index: number, handle: ReactNode) => ReactNode
  as?: 'ul' | 'div'
  className?: string
  itemClassName?: (item: T) => string
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = items.findIndex((item) => item.id === active.id)
    const to = items.findIndex((item) => item.id === over.id)
    if (from >= 0 && to >= 0) onMove(from, to)
  }

  const Container = as
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      accessibility={PT_BR}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <Container className={className}>
          {items.map((item, index) => (
            <Item
              key={item.id}
              item={item}
              index={index}
              tag={as === 'ul' ? 'li' : 'div'}
              className={itemClassName?.(item)}
              render={render}
            />
          ))}
        </Container>
      </SortableContext>
    </DndContext>
  )
}
