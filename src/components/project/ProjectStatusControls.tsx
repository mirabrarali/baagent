import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Play, Pause, Square, ChevronDown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ProjectStatus } from '@/types/database';

interface ProjectStatusControlsProps {
  status: ProjectStatus;
  onStatusChange: (status: ProjectStatus) => void;
  isUpdating?: boolean;
  compact?: boolean;
}

const statusConfig: Record<ProjectStatus, { label: string; color: string; bgColor: string }> = {
  draft: {
    label: 'Draft',
    color: 'text-muted-foreground',
    bgColor: 'bg-muted',
  },
  in_progress: {
    label: 'In Progress',
    color: 'text-success',
    bgColor: 'bg-success/10',
  },
  paused: {
    label: 'Paused',
    color: 'text-warning',
    bgColor: 'bg-warning/10',
  },
  completed: {
    label: 'Completed',
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
};

export function ProjectStatusControls({
  status,
  onStatusChange,
  isUpdating = false,
  compact = false,
}: ProjectStatusControlsProps) {
  const config = statusConfig[status] || statusConfig.draft;

  const handleStart = () => onStatusChange('in_progress');
  const handlePause = () => onStatusChange('paused');
  const handleStop = () => onStatusChange('completed');
  const handleResume = () => onStatusChange('in_progress');

  if (compact) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2" disabled={isUpdating}>
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Badge variant="outline" className={cn('font-normal', config.bgColor, config.color)}>
                {config.label}
              </Badge>
            )}
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {(status === 'draft' || status === 'paused') && (
            <DropdownMenuItem onClick={handleStart}>
              <Play className="h-4 w-4 mr-2 text-success" />
              Start Project
            </DropdownMenuItem>
          )}
          {status === 'in_progress' && (
            <>
              <DropdownMenuItem onClick={handlePause}>
                <Pause className="h-4 w-4 mr-2 text-warning" />
                Pause Project
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleStop}>
                <Square className="h-4 w-4 mr-2 text-destructive" />
                Complete Project
              </DropdownMenuItem>
            </>
          )}
          {status === 'completed' && (
            <DropdownMenuItem onClick={handleResume}>
              <Play className="h-4 w-4 mr-2 text-success" />
              Reopen Project
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {/* Status Badge */}
      <Badge variant="outline" className={cn('font-medium px-3 py-1', config.bgColor, config.color)}>
        {config.label}
      </Badge>

      {/* Action Buttons */}
      <div className="flex items-center gap-1.5">
        {(status === 'draft' || status === 'paused') && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleStart}
            disabled={isUpdating}
            className="gap-1.5 text-success hover:text-success hover:bg-success/10"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{status === 'paused' ? 'Resume' : 'Start'}</span>
          </Button>
        )}

        {status === 'in_progress' && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={handlePause}
              disabled={isUpdating}
              className="gap-1.5 text-warning hover:text-warning hover:bg-warning/10"
            >
              {isUpdating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Pause</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleStop}
              disabled={isUpdating}
              className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Square className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Complete</span>
            </Button>
          </>
        )}

        {status === 'completed' && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleResume}
            disabled={isUpdating}
            className="gap-1.5 text-success hover:text-success hover:bg-success/10"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Reopen</span>
          </Button>
        )}
      </div>
    </div>
  );
}
