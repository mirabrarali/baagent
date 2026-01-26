import { FileText, FolderOpen, MessageSquare, Sparkles, ClipboardList, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  type: "projects" | "documents" | "questions" | "prd" | "artifacts" | "estimates" | "chat";
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

const emptyStates = {
  projects: {
    icon: FolderOpen,
    title: "No projects yet",
    description: "Create your first project to start generating PRDs and delivery artifacts.",
    actionLabel: "Create Project",
  },
  documents: {
    icon: FileText,
    title: "No documents uploaded",
    description: "Upload documents like requirements, notes, or specs to provide context for AI.",
    actionLabel: "Upload Documents",
  },
  questions: {
    icon: ClipboardList,
    title: "No questions answered",
    description: "Answer questions to help AI understand your project better and generate accurate PRDs.",
    actionLabel: "Start Answering",
  },
  prd: {
    icon: Sparkles,
    title: "No PRD generated",
    description: "Answer questions and upload documents first, then generate a comprehensive PRD.",
    actionLabel: "Generate PRD",
  },
  artifacts: {
    icon: ClipboardList,
    title: "No artifacts generated",
    description: "Generate a PRD first, then create epics, user stories, and test cases.",
    actionLabel: "Generate Artifacts",
  },
  estimates: {
    icon: Calculator,
    title: "No estimates yet",
    description: "Generate artifacts first, then create effort and budget estimates.",
    actionLabel: "Generate Estimates",
  },
  chat: {
    icon: MessageSquare,
    title: "Start a conversation",
    description: "Ask questions about your project, get suggestions, or explore requirements.",
    actionLabel: "Say Hello",
  },
};

export function EmptyState({ 
  type, 
  title, 
  description, 
  actionLabel, 
  onAction,
  className 
}: EmptyStateProps) {
  const config = emptyStates[type];
  const Icon = config.icon;

  return (
    <div className={cn(
      "flex flex-col items-center justify-center py-16 px-6 text-center",
      className
    )}>
      <div className="relative mb-6">
        {/* Decorative background */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-accent/20 rounded-full blur-2xl scale-150" />
        
        {/* Icon container */}
        <div className="relative bg-gradient-to-br from-primary/10 to-accent/10 p-6 rounded-2xl border border-border/50">
          <Icon className="h-12 w-12 text-primary" strokeWidth={1.5} />
        </div>
      </div>

      <h3 className="text-xl font-semibold text-foreground mb-2">
        {title || config.title}
      </h3>
      
      <p className="text-muted-foreground max-w-sm mb-6">
        {description || config.description}
      </p>

      {onAction && (
        <Button 
          onClick={onAction}
          className="bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-opacity"
        >
          <Sparkles className="mr-2 h-4 w-4" />
          {actionLabel || config.actionLabel}
        </Button>
      )}
    </div>
  );
}
