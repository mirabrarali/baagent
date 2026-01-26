import React, { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Accordion } from '@/components/ui/accordion';
import { Card, CardContent } from '@/components/ui/card';
import { SortableArtifactCard } from './SortableArtifactCard';
import { Artifact } from '@/types/database';
import { LucideIcon } from 'lucide-react';

interface SortableArtifactListProps {
  artifacts: Artifact[];
  onReorder: (artifacts: Artifact[]) => void;
  onDelete: (artifact: Artifact) => void;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (id: string, selected: boolean) => void;
}

export function SortableArtifactList({
  artifacts,
  onReorder,
  onDelete,
  emptyIcon: EmptyIcon,
  emptyTitle,
  emptyDescription,
  selectable = false,
  selectedIds = new Set(),
  onSelectionChange,
}: SortableArtifactListProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (over && active.id !== over.id) {
      const oldIndex = artifacts.findIndex((a) => a.id === active.id);
      const newIndex = artifacts.findIndex((a) => a.id === over.id);
      const reordered = arrayMove(artifacts, oldIndex, newIndex);
      
      // Update display_order for each artifact
      const withOrder = reordered.map((artifact, index) => ({
        ...artifact,
        display_order: index,
      }));
      
      onReorder(withOrder);
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
  };

  const activeArtifact = activeId ? artifacts.find((a) => a.id === activeId) : null;

  if (artifacts.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <EmptyIcon className="h-8 w-8 text-muted-foreground mb-4" />
          <h3 className="font-semibold mb-2">{emptyTitle}</h3>
          <p className="text-muted-foreground">{emptyDescription}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <SortableContext items={artifacts.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <Accordion type="multiple" className="space-y-2">
          {artifacts.map((artifact) => (
            <SortableArtifactCard
              key={artifact.id}
              artifact={artifact}
              onDelete={onDelete}
              selectable={selectable}
              isSelected={selectedIds.has(artifact.id)}
              onSelectionChange={onSelectionChange}
            />
          ))}
        </Accordion>
      </SortableContext>

      <DragOverlay>
        {activeArtifact && (
          <div className="border rounded-lg px-4 py-3 bg-card shadow-xl ring-2 ring-primary">
            <div className="flex items-center gap-3">
              <span className="font-medium">{activeArtifact.title}</span>
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
