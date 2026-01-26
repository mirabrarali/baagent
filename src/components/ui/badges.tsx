import { Badge } from "@/components/ui/badge";
import { Sparkles, User, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ConfidenceBadgeProps {
  level: "high" | "medium" | "low";
  showLabel?: boolean;
  className?: string;
}

export function ConfidenceBadge({ level, showLabel = true, className }: ConfidenceBadgeProps) {
  const config = {
    high: {
      label: "High Confidence",
      color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800",
      icon: CheckCircle,
    },
    medium: {
      label: "Medium Confidence",
      color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800",
      icon: CheckCircle,
    },
    low: {
      label: "Low Confidence",
      color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800",
      icon: CheckCircle,
    },
  };

  const { label, color, icon: Icon } = config[level];

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={cn("gap-1 font-medium border", color, className)}>
            <Icon className="h-3 w-3" />
            {showLabel && <span className="capitalize">{level}</span>}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface SourceBadgeProps {
  type: "ai" | "user" | "document";
  label?: string;
  className?: string;
}

export function SourceBadge({ type, label, className }: SourceBadgeProps) {
  const config = {
    ai: {
      icon: Sparkles,
      defaultLabel: "AI Generated",
      color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800",
    },
    user: {
      icon: User,
      defaultLabel: "User Edited",
      color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800",
    },
    document: {
      icon: CheckCircle,
      defaultLabel: "From Document",
      color: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400 border-gray-200 dark:border-gray-800",
    },
  };

  const { icon: Icon, defaultLabel, color } = config[type];

  return (
    <Badge variant="outline" className={cn("gap-1 border", color, className)}>
      <Icon className="h-3 w-3" />
      <span>{label || defaultLabel}</span>
    </Badge>
  );
}

interface StatusBadgeProps {
  status: "draft" | "in_progress" | "paused" | "completed" | "pending" | "error";
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = {
    draft: {
      label: "Draft",
      color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    },
    in_progress: {
      label: "In Progress",
      color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    },
    paused: {
      label: "Paused",
      color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
    },
    completed: {
      label: "Completed",
      color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    },
    pending: {
      label: "Pending",
      color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    },
    error: {
      label: "Error",
      color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    },
  };

  const { label, color } = config[status] || config.draft;

  return (
    <Badge className={cn("font-medium", color, className)}>
      {label}
    </Badge>
  );
}

interface PriorityBadgeProps {
  priority: "high" | "medium" | "low";
  className?: string;
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  const config = {
    high: {
      label: "High",
      color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    },
    medium: {
      label: "Medium",
      color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    },
    low: {
      label: "Low",
      color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    },
  };

  const { label, color } = config[priority];

  return (
    <Badge className={cn("font-medium capitalize", color, className)}>
      {label}
    </Badge>
  );
}
