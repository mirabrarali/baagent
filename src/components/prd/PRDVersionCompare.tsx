import React, { useState, useMemo } from 'react';
import { diffWords, diffLines, Change } from 'diff';
import { GitCompare, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { PRD, PRDContent } from '@/types/database';
import { cn } from '@/lib/utils';

interface PRDVersionCompareProps {
  versions: PRD[];
  currentVersion: PRD | null;
  sectionLabels: Array<{ key: string; label: string }>;
}

export function PRDVersionCompare({
  versions,
  currentVersion,
  sectionLabels,
}: PRDVersionCompareProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [leftVersion, setLeftVersion] = useState<string>('');
  const [rightVersion, setRightVersion] = useState<string>('');
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [diffMode, setDiffMode] = useState<'words' | 'lines'>('words');

  // Initialize versions when dialog opens
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open && versions.length >= 2) {
      setRightVersion(versions[0]?.id || '');
      setLeftVersion(versions[1]?.id || '');
    }
  };

  const leftPRD = useMemo(
    () => versions.find((v) => v.id === leftVersion),
    [versions, leftVersion]
  );
  const rightPRD = useMemo(
    () => versions.find((v) => v.id === rightVersion),
    [versions, rightVersion]
  );

  const getDiff = (sectionKey: string): Change[] => {
    if (!leftPRD || !rightPRD) return [];

    const leftContent = (leftPRD.content as PRDContent)[sectionKey as keyof PRDContent] || '';
    const rightContent = (rightPRD.content as PRDContent)[sectionKey as keyof PRDContent] || '';

    if (diffMode === 'lines') {
      return diffLines(leftContent, rightContent);
    }
    return diffWords(leftContent, rightContent);
  };

  const getChangeStats = () => {
    let additions = 0;
    let deletions = 0;

    sectionLabels.forEach(({ key }) => {
      const diff = getDiff(key);
      diff.forEach((part) => {
        if (part.added) additions += part.value.length;
        if (part.removed) deletions += part.value.length;
      });
    });

    return { additions, deletions };
  };

  const stats = useMemo(() => getChangeStats(), [leftVersion, rightVersion, diffMode]);

  const renderDiff = (sectionKey: string) => {
    const diff = getDiff(sectionKey);

    if (diff.length === 0) {
      return (
        <div className="text-muted-foreground text-center py-8">
          Select two versions to compare
        </div>
      );
    }

    const hasChanges = diff.some((part) => part.added || part.removed);

    if (!hasChanges) {
      return (
        <div className="text-muted-foreground text-center py-8">
          No changes in this section
        </div>
      );
    }

    return (
      <div className="font-mono text-sm whitespace-pre-wrap leading-relaxed">
        {diff.map((part, index) => (
          <span
            key={index}
            className={cn(
              part.added && 'bg-success/20 text-success-foreground',
              part.removed && 'bg-destructive/20 text-destructive line-through'
            )}
          >
            {part.value}
          </span>
        ))}
      </div>
    );
  };

  const sectionHasChanges = (sectionKey: string) => {
    const diff = getDiff(sectionKey);
    return diff.some((part) => part.added || part.removed);
  };

  if (versions.length < 2) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <GitCompare className="mr-2 h-4 w-4" />
          Compare Versions
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitCompare className="h-5 w-5" />
            Compare PRD Versions
          </DialogTitle>
          <DialogDescription>
            See what changed between different versions of your PRD
          </DialogDescription>
        </DialogHeader>

        {/* Version Selectors */}
        <div className="flex items-center gap-4 py-4 border-b">
          <div className="flex items-center gap-2 flex-1">
            <span className="text-sm text-muted-foreground w-16">From:</span>
            <Select value={leftVersion} onValueChange={setLeftVersion}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select version" />
              </SelectTrigger>
              <SelectContent>
                {versions.map((v) => (
                  <SelectItem key={v.id} value={v.id} disabled={v.id === rightVersion}>
                    Version {v.version}
                    {v.is_current && ' (current)'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2 flex-1">
            <span className="text-sm text-muted-foreground w-16">To:</span>
            <Select value={rightVersion} onValueChange={setRightVersion}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select version" />
              </SelectTrigger>
              <SelectContent>
                {versions.map((v) => (
                  <SelectItem key={v.id} value={v.id} disabled={v.id === leftVersion}>
                    Version {v.version}
                    {v.is_current && ' (current)'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Select value={diffMode} onValueChange={(v) => setDiffMode(v as 'words' | 'lines')}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="words">Word diff</SelectItem>
                <SelectItem value="lines">Line diff</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 py-2">
          <Badge variant="outline" className="bg-success/10 text-success">
            +{stats.additions} additions
          </Badge>
          <Badge variant="outline" className="bg-destructive/10 text-destructive">
            -{stats.deletions} deletions
          </Badge>
        </div>

        {/* Section Tabs + Diff View */}
        <div className="flex-1 flex gap-4 min-h-0">
          {/* Section List */}
          <div className="w-48 shrink-0 border-r pr-4">
            <div className="space-y-1">
              {sectionLabels.map(({ key, label }) => {
                const hasChanges = sectionHasChanges(key);
                return (
                  <button
                    key={key}
                    onClick={() => setActiveSection(key)}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors',
                      activeSection === key
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate">{label}</span>
                      {hasChanges && activeSection !== key && (
                        <div className="h-2 w-2 rounded-full bg-warning" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Diff Content */}
          <ScrollArea className="flex-1">
            <div className="p-4 bg-muted/30 rounded-lg min-h-full">
              <h3 className="font-medium mb-4">
                {sectionLabels.find((s) => s.key === activeSection)?.label}
              </h3>
              {renderDiff(activeSection)}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}
