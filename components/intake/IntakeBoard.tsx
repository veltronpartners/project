"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  DndContext,
  useDraggable,
  useDroppable,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { updateEngagementStatus } from "@/app/(portal)/intake/actions";
import { healthScoreBand } from "@/lib/vcore";
import { cn } from "@/lib/utils";
import type { Engagement } from "@/types";

const COLUMNS: { status: string; label: string; draggable: boolean }[] = [
  { status: "pending", label: "Pending", draggable: true },
  { status: "in_progress", label: "In Progress", draggable: true },
  { status: "under_review", label: "Under Review", draggable: true },
  { status: "approved", label: "Approved", draggable: false },
  { status: "declined", label: "Declined", draggable: false },
];

const PRIORITY_STYLES: Record<string, string> = {
  high: "bg-danger/15 text-danger",
  medium: "bg-warning/15 text-warning",
  low: "bg-muted text-text-muted",
};

export function IntakeBoard({ engagements, canDrag }: { engagements: Engagement[]; canDrag: boolean }) {
  const [items, setItems] = useState(engagements);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const newStatus = over.id as string;
    const engagementId = active.id as string;
    const current = items.find((e) => e.id === engagementId);
    if (!current || current.overall_status === newStatus) return;

    setItems((prev) =>
      prev.map((e) => (e.id === engagementId ? { ...e, overall_status: newStatus as Engagement["overall_status"] } : e)),
    );
    startTransition(() => {
      updateEngagementStatus(engagementId, newStatus);
    });
  }

  const activeItem = items.find((e) => e.id === activeId);

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {COLUMNS.map((col) => (
          <BoardColumn
            key={col.status}
            status={col.status}
            label={col.label}
            droppable={canDrag && col.draggable}
            cards={items.filter((e) => e.overall_status === col.status)}
            canDrag={canDrag}
          />
        ))}
      </div>
      <DragOverlay>
        {activeItem && (
          <div className="w-72 rotate-2 rounded-xl bg-card p-3 shadow-xl ring-1 ring-foreground/5">
            <EngagementCardContent engagement={activeItem} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function BoardColumn({
  status,
  label,
  droppable,
  cards,
  canDrag,
}: {
  status: string;
  label: string;
  droppable: boolean;
  cards: Engagement[];
  canDrag: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: !droppable });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "w-72 shrink-0 rounded-2xl bg-muted/30 p-2.5 transition-colors",
        isOver && droppable && "bg-veltron-gold/10 ring-2 ring-veltron-gold/40",
      )}
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">{label}</h3>
        <span className="text-xs text-text-muted">{cards.length}</span>
      </div>
      <div className="space-y-2">
        {cards.map((e) => (
          <DraggableCard key={e.id} engagement={e} disabled={!canDrag} />
        ))}
        {cards.length === 0 && <p className="px-1 py-3 text-center text-xs text-text-muted">No engagements</p>}
      </div>
    </div>
  );
}

function DraggableCard({ engagement, disabled }: { engagement: Engagement; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: engagement.id,
    disabled,
  });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: isDragging ? 0.3 : 1 }
    : undefined;

  return (
    <Link
      href={`/intake/${engagement.id}/stage/${engagement.current_stage}`}
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "block rounded-xl bg-card p-3 shadow-sm ring-1 ring-foreground/5 transition-shadow hover:shadow-md",
        !disabled && "cursor-grab active:cursor-grabbing",
      )}
    >
      <EngagementCardContent engagement={engagement} />
    </Link>
  );
}

function EngagementCardContent({ engagement }: { engagement: Engagement }) {
  return (
    <>
      <p className="truncate text-sm font-semibold">{engagement.company_name}</p>
      <p className="font-mono text-[10px] text-text-muted">{engagement.ref_number}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[10px] text-text-muted">Stage {engagement.current_stage}/6</span>
        {engagement.priority_level && (
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] font-medium capitalize",
              PRIORITY_STYLES[engagement.priority_level],
            )}
          >
            {engagement.priority_level}
          </span>
        )}
      </div>
      {engagement.health_score !== null && (
        <p className="mt-1 text-[10px] text-text-muted">
          {engagement.health_score} — {healthScoreBand(engagement.health_score)}
        </p>
      )}
    </>
  );
}
