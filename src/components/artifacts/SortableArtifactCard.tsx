import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Artifact } from '@/types/database';
import { cn } from '@/lib/utils';

interface SortableArtifactCardProps {
  artifact: Artifact;
  onDelete: (artifact: Artifact) => void;
  selectable?: boolean;
  isSelected?: boolean;
  onSelectionChange?: (id: string, selected: boolean) => void;
}

export function SortableArtifactCard({ 
  artifact, 
  onDelete,
  selectable = false,
  isSelected = false,
  onSelectionChange,
}: SortableArtifactCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: artifact.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const content = artifact.content as any;

  const handleCheckboxChange = (checked: boolean) => {
    onSelectionChange?.(artifact.id, checked);
  };

  return (
    <AccordionItem
      ref={setNodeRef}
      style={style}
      value={artifact.id}
      className={cn(
        'border rounded-lg px-4 mb-2 bg-card',
        isDragging && 'opacity-50 shadow-lg ring-2 ring-primary',
        isSelected && 'ring-2 ring-primary bg-primary/5'
      )}
    >
      <div className="flex items-center">
        {selectable && (
          <Checkbox
            checked={isSelected}
            onCheckedChange={handleCheckboxChange}
            className="mr-2"
            onClick={(e) => e.stopPropagation()}
          />
        )}
        <button
          {...attributes}
          {...listeners}
          className="p-2 -ml-2 cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground touch-none"
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <AccordionTrigger className="hover:no-underline flex-1">
          <div className="flex items-center gap-3 text-left">
            <span className="font-medium">{artifact.title}</span>
            {content?.priority && (
              <Badge
                variant="outline"
                className={
                  content.priority === 'high'
                    ? 'bg-destructive/10 text-destructive'
                    : content.priority === 'medium'
                    ? 'bg-warning/10 text-warning'
                    : 'bg-muted text-muted-foreground'
                }
              >
                {content.priority}
              </Badge>
            )}
            {content?.storyPoints && (
              <Badge variant="outline">{content.storyPoints} pts</Badge>
            )}
          </div>
        </AccordionTrigger>
      </div>
      <AccordionContent className="pt-2 pb-4">
        <div className="space-y-4">
          {artifact.description && (
            <p className="text-sm text-muted-foreground">{artifact.description}</p>
          )}

          {content?.acceptanceCriteria?.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-2">Acceptance Criteria</h4>
              <ul className="text-sm space-y-1">
                {content.acceptanceCriteria.map((ac: string, i: number) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-success">✓</span>
                    {ac}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {content?.edgeCases?.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-2">Edge Cases</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                {content.edgeCases.map((ec: string, i: number) => (
                  <li key={i}>• {ec}</li>
                ))}
              </ul>
            </div>
          )}

          {content?.testSteps?.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-2">Test Steps</h4>
              <ol className="text-sm space-y-1 list-decimal list-inside text-muted-foreground">
                {content.testSteps.map((step: string, i: number) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              {content.expectedResult && (
                <p className="text-sm mt-2">
                  <strong>Expected:</strong> {content.expectedResult}
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => onDelete(artifact)}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
