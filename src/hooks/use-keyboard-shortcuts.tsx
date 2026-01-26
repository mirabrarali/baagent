import { useEffect, useCallback, useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  description: string;
  action: () => void;
}

export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[]) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        if (e.key !== "Escape" && !(e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
          return;
        }
      }

      for (const shortcut of shortcuts) {
        const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatch = shortcut.ctrlKey ? e.ctrlKey : !e.ctrlKey;
        const metaMatch = shortcut.metaKey ? e.metaKey : !e.metaKey;
        const shiftMatch = shortcut.shiftKey ? e.shiftKey : !e.shiftKey;
        const altMatch = shortcut.altKey ? e.altKey : !e.altKey;

        const modifierMatch = shortcut.ctrlKey || shortcut.metaKey
          ? (e.ctrlKey || e.metaKey)
          : (!e.ctrlKey && !e.metaKey);

        if (keyMatch && shiftMatch && altMatch && (shortcut.ctrlKey || shortcut.metaKey ? modifierMatch : (ctrlMatch && metaMatch))) {
          e.preventDefault();
          shortcut.action();
          break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcuts]);
}

export function useAutosave<T>(
  data: T,
  onSave: (data: T) => Promise<void>,
  delay: number = 2000,
  enabled: boolean = true
) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const { toast } = useToast();

  const save = useCallback(async () => {
    if (!hasChanges || !enabled) return;

    setIsSaving(true);
    try {
      await onSave(data);
      setLastSaved(new Date());
      setHasChanges(false);
    } catch (error) {
      console.error("Autosave failed:", error);
      toast({
        title: "Autosave failed",
        description: "Your changes couldn't be saved. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }, [data, onSave, hasChanges, enabled, toast]);

  useEffect(() => {
    setHasChanges(true);
  }, [data]);

  useEffect(() => {
    if (!hasChanges || !enabled) return;

    const timer = setTimeout(save, delay);
    return () => clearTimeout(timer);
  }, [data, delay, hasChanges, enabled, save]);

  return {
    isSaving,
    lastSaved,
    hasChanges,
    forceSave: save,
  };
}

export function formatLastSaved(date: Date | null): string {
  if (!date) return "";

  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);

  if (seconds < 10) return "Saved just now";
  if (seconds < 60) return "Saved " + seconds + " seconds ago";
  if (minutes < 60) return "Saved " + minutes + " minute" + (minutes > 1 ? "s" : "") + " ago";

  return "Saved at " + date.toLocaleTimeString();
}

interface ShortcutHintProps {
  keys: string[];
  className?: string;
}

export function ShortcutHint({ keys, className }: ShortcutHintProps) {
  const isMac = typeof navigator !== "undefined" && navigator.platform.includes("Mac");

  const formatKey = (key: string): string => {
    const keyLower = key.toLowerCase();
    if (keyLower === "ctrl") return isMac ? "\u2303" : "Ctrl";
    if (keyLower === "meta" || keyLower === "cmd") return isMac ? "\u2318" : "Ctrl";
    if (keyLower === "alt") return isMac ? "\u2325" : "Alt";
    if (keyLower === "shift") return isMac ? "\u21E7" : "Shift";
    if (keyLower === "enter") return "\u21B5";
    if (keyLower === "escape" || keyLower === "esc") return "Esc";
    if (keyLower === "arrowup") return "\u2191";
    if (keyLower === "arrowdown") return "\u2193";
    if (keyLower === "arrowleft") return "\u2190";
    if (keyLower === "arrowright") return "\u2192";
    return key.toUpperCase();
  };

  const renderKeys = keys.map((key, index) => {
    const formattedKey = formatKey(key);
    const isLast = index === keys.length - 1;
    return (
      <span key={index}>
        <kbd className="inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-medium bg-muted rounded border border-border">
          {formattedKey}
        </kbd>
        {!isLast && <span className="mx-0.5">+</span>}
      </span>
    );
  });

  return <span className={className}>{renderKeys}</span>;
}
