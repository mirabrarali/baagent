import * as React from "react";
import { useState, useRef, useEffect } from "react";
import { Check, X, Pencil, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface InlineEditProps {
  value: string;
  onSave: (value: string) => Promise<void> | void;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
}

export function InlineEdit({
  value,
  onSave,
  multiline = false,
  placeholder = "Click to edit...",
  className,
  inputClassName,
  disabled = false,
}: InlineEditProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setEditValue(value);
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSave = async () => {
    if (editValue === value) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(editValue);
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to save:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setEditValue(value);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !multiline) {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Enter" && e.metaKey) {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      handleCancel();
    }
  };

  if (isEditing) {
    const InputComponent = multiline ? Textarea : Input;

    return (
      <div className={cn("flex items-start gap-2", className)}>
        <InputComponent
          ref={inputRef as any}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            // Delay to allow button clicks to register
            setTimeout(() => {
              if (!isSaving) handleCancel();
            }, 150);
          }}
          placeholder={placeholder}
          className={cn("flex-1", inputClassName)}
          disabled={isSaving}
        />
        <div className="flex gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={handleCancel}
            disabled={isSaving}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative cursor-pointer rounded-md transition-colors",
        !disabled && "hover:bg-muted/50",
        className
      )}
      onClick={() => !disabled && setIsEditing(true)}
    >
      <span className={cn(!value && "text-muted-foreground italic")}>
        {value || placeholder}
      </span>
      {!disabled && (
        <Pencil className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      )}
    </div>
  );
}

interface EditableCardProps {
  title: string;
  content: string;
  onSaveTitle?: (value: string) => Promise<void>;
  onSaveContent?: (value: string) => Promise<void>;
  badge?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

export function EditableCard({
  title,
  content,
  onSaveTitle,
  onSaveContent,
  badge,
  footer,
  className,
  disabled = false,
}: EditableCardProps) {
  return (
    <div
      className={cn(
        "border rounded-lg bg-card p-4 space-y-3 transition-shadow hover:shadow-md",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1">
          {onSaveTitle ? (
            <InlineEdit
              value={title}
              onSave={onSaveTitle}
              className="font-semibold text-foreground py-1 px-2 -mx-2"
              disabled={disabled}
            />
          ) : (
            <h4 className="font-semibold text-foreground">{title}</h4>
          )}
        </div>
        {badge}
      </div>

      {onSaveContent ? (
        <InlineEdit
          value={content}
          onSave={onSaveContent}
          multiline
          className="text-sm text-muted-foreground py-1 px-2 -mx-2"
          inputClassName="min-h-[80px]"
          disabled={disabled}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{content}</p>
      )}

      {footer && <div className="pt-2 border-t border-border/50">{footer}</div>}
    </div>
  );
}
