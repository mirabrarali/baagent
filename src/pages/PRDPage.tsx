import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useProject } from '@/hooks/useProjects';
import { usePRD } from '@/hooks/usePRD';
import { usePRDComments } from '@/hooks/usePRDComments';
import { useQuestions, useProjectAnswers } from '@/hooks/useQuestions';
import { useDocuments } from '@/hooks/useDocuments';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PRDCommentsPanel } from '@/components/prd/PRDCommentsPanel';
import { PRDVersionCompare } from '@/components/prd/PRDVersionCompare';
import { supabase } from '@/integrations/supabase/client';
import {
  Loader2,
  Save,
  Download,
  History,
  FileText,
  Target,
  Users,
  GitBranch,
  CheckSquare,
  Shield,
  AlertTriangle,
  XCircle,
  BarChart3,
  Wand2,
  Sparkles,
} from 'lucide-react';
import { PRDContent } from '@/types/database';
import { toast } from '@/hooks/use-toast';

const PRD_SECTIONS = [
  { key: 'overview', label: 'Overview', icon: FileText },
  { key: 'objectives', label: 'Objectives', icon: Target },
  { key: 'personas', label: 'Personas', icon: Users },
  { key: 'userJourneys', label: 'User Journeys', icon: GitBranch },
  { key: 'functionalRequirements', label: 'Functional Requirements', icon: CheckSquare },
  { key: 'nonFunctionalRequirements', label: 'Non-Functional Requirements', icon: Shield },
  { key: 'assumptions', label: 'Assumptions', icon: AlertTriangle },
  { key: 'risks', label: 'Risks', icon: AlertTriangle },
  { key: 'outOfScope', label: 'Out of Scope', icon: XCircle },
  { key: 'successMetrics', label: 'Success Metrics', icon: BarChart3 },
] as const;

export default function PRDPage() {
  const { projectId } = useParams();
  const { data: project } = useProject(projectId);
  const { prd, versions, savePRD, updatePRD, restoreVersion, isLoading } = usePRD(projectId);
  const { comments, addComment, resolveComment, deleteComment } = usePRDComments(prd?.id);
  const { data: categories } = useQuestions();
  const { answers } = useProjectAnswers(projectId);
  const { documents } = useDocuments(projectId);

  const [activeSection, setActiveSection] = useState<string>('overview');
  const [content, setContent] = useState<PRDContent>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (prd?.content) {
      setContent(prd.content);
    }
  }, [prd]);

  const handleContentChange = (key: string, value: string) => {
    setContent((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    await savePRD.mutateAsync(content);
    setHasChanges(false);
  };

  const handleGeneratePRD = async () => {
    if (!projectId) return;

    // Gather context
    const documentTexts = documents.map((d) => d.extracted_text).filter(Boolean).join('\n\n');

    // Build Q&A context
    const qaContext = answers
      .map((a) => {
        const question = categories
          ?.flatMap((c) => c.questions)
          .find((q) => q.id === a.question_id);
        const answer = a.answer || a.ai_generated_answer;
        return question && answer ? `Q: ${question.question_text}\nA: ${answer}` : null;
      })
      .filter(Boolean)
      .join('\n\n');

    const projectContext = `
Project: ${project?.name || 'Untitled'}
Domain: ${project?.domain || 'Not specified'}
Description: ${project?.description || 'Not provided'}
Problem Statement: ${project?.problem_statement || 'Not provided'}
Target Users: ${project?.target_users || 'Not specified'}
Constraints: ${project?.constraints || 'None specified'}
Timeline: ${project?.timeline_goal || 'Not specified'}

Questions & Answers:
${qaContext || 'No Q&A data'}

Document Content:
${documentTexts || 'No documents'}
    `.trim();

    setIsGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke('ai-prd', {
        body: { projectContext, projectName: project?.name },
      });

      if (error) throw error;

      const generatedContent = data.prd as PRDContent;
      setContent(generatedContent);
      await savePRD.mutateAsync(generatedContent);

      toast({
        title: 'PRD generated',
        description: 'Your PRD has been generated and saved.',
      });
    } catch (error) {
      console.error('Error generating PRD:', error);
      toast({
        title: 'Error generating PRD',
        description: 'Failed to generate PRD. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExport = (format: string) => {
    let fileContent = '';
    const fileName = `${project?.name || 'PRD'}-${new Date().toISOString().split('T')[0]}`;

    if (format === 'markdown') {
      fileContent = PRD_SECTIONS.map(
        (section) => `## ${section.label}\n\n${content[section.key as keyof PRDContent] || 'Not defined'}\n`
      ).join('\n');

      const blob = new Blob([fileContent], { type: 'text/markdown' });
      downloadFile(blob, `${fileName}.md`);
    } else if (format === 'json') {
      fileContent = JSON.stringify(content, null, 2);
      const blob = new Blob([fileContent], { type: 'application/json' });
      downloadFile(blob, `${fileName}.json`);
    }

    toast({
      title: 'Export complete',
      description: `PRD exported as ${format.toUpperCase()}.`,
    });
  };

  const downloadFile = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAddComment = async (sectionKey: string, commentContent: string, parentId?: string) => {
    await addComment.mutateAsync({ sectionKey, content: commentContent, parentId });
  };

  const handleResolveComment = async (id: string, isResolved: boolean) => {
    await resolveComment.mutateAsync({ id, isResolved });
  };

  const handleDeleteComment = async (id: string) => {
    await deleteComment.mutateAsync(id);
  };

  const currentSection = PRD_SECTIONS.find((s) => s.key === activeSection);

  // Count unresolved comments per section
  const getUnresolvedCount = (sectionKey: string) => {
    return comments.filter(
      (c) => c.section_key === sectionKey && !c.is_resolved && !c.parent_id
    ).length;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">PRD Document</h1>
          <p className="text-muted-foreground">
            Generate and edit your Product Requirements Document
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={handleGeneratePRD}
            disabled={isGenerating}
            className="gradient-primary text-primary-foreground"
          >
            {isGenerating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="mr-2 h-4 w-4" />
            )}
            Generate PRD
          </Button>

          <Button
            variant="outline"
            onClick={handleSave}
            disabled={!hasChanges || savePRD.isPending}
          >
            {savePRD.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => handleExport('markdown')}>
                Export as Markdown
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('json')}>
                Export as JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Version Compare */}
          <PRDVersionCompare
            versions={versions}
            currentVersion={prd}
            sectionLabels={PRD_SECTIONS.map((s) => ({ key: s.key, label: s.label }))}
          />

          {versions.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <History className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {versions.map((v) => (
                  <DropdownMenuItem
                    key={v.id}
                    onClick={() => !v.is_current && restoreVersion.mutateAsync(v.version)}
                    className={v.is_current ? 'bg-muted' : ''}
                  >
                    Version {v.version}
                    {v.is_current && ' (current)'}
                    <span className="ml-auto text-xs text-muted-foreground">
                      {new Date(v.created_at).toLocaleDateString()}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {prd && (
        <div className="text-sm text-muted-foreground">
          Version {prd.version} • Last updated {new Date(prd.updated_at).toLocaleString()}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Section Navigation */}
        <Card className="lg:col-span-1 h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Sections</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <div className="space-y-1">
              {PRD_SECTIONS.map((section) => {
                const Icon = section.icon;
                const hasContent = !!content[section.key as keyof PRDContent];
                const unresolvedCount = getUnresolvedCount(section.key);
                return (
                  <button
                    key={section.key}
                    onClick={() => setActiveSection(section.key)}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      activeSection === section.key
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate flex-1">{section.label}</span>
                    <div className="flex items-center gap-1">
                      {unresolvedCount > 0 && (
                        <Badge
                          variant="secondary"
                          className={`h-5 px-1.5 text-xs ${
                            activeSection === section.key
                              ? 'bg-primary-foreground/20 text-primary-foreground'
                              : ''
                          }`}
                        >
                          {unresolvedCount}
                        </Badge>
                      )}
                      {hasContent && activeSection !== section.key && unresolvedCount === 0 && (
                        <div className="h-2 w-2 rounded-full bg-success" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Content Editor */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                {currentSection && <currentSection.icon className="h-5 w-5 text-primary" />}
                {currentSection?.label}
              </CardTitle>
              {prd && (
                <PRDCommentsPanel
                  sectionKey={activeSection}
                  sectionLabel={currentSection?.label || ''}
                  comments={comments}
                  onAddComment={(content, parentId) =>
                    handleAddComment(activeSection, content, parentId)
                  }
                  onResolveComment={handleResolveComment}
                  onDeleteComment={handleDeleteComment}
                />
              )}
            </div>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder={`Enter ${currentSection?.label.toLowerCase()} content...`}
              value={content[activeSection as keyof PRDContent] || ''}
              onChange={(e) => handleContentChange(activeSection, e.target.value)}
              rows={16}
              className="resize-none font-mono text-sm"
            />

            {/* AI Generated Badge */}
            {content[activeSection as keyof PRDContent] && (
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="h-3 w-3" />
                <span>AI-generated content - review and edit as needed</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
