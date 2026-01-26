import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProject } from '@/hooks/useProjects';
import { useArtifacts } from '@/hooks/useArtifacts';
import { useQuestions, useProjectAnswers } from '@/hooks/useQuestions';
import { useDocuments } from '@/hooks/useDocuments';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { SortableArtifactList } from '@/components/artifacts/SortableArtifactList';
import { ArtifactDependencyTree } from '@/components/artifacts/ArtifactDependencyTree';
import { PRDUploadDialog } from '@/components/artifacts/PRDUploadDialog';
import { supabase } from '@/integrations/supabase/client';
import {
  Loader2,
  Download,
  Wand2,
  Layers,
  BookOpen,
  TestTube,
  GripVertical,
  GitBranch,
  FileUp,
  CheckSquare,
  X,
} from 'lucide-react';
import { Artifact, ArtifactType } from '@/types/database';
import { toast } from '@/hooks/use-toast';

export default function ArtifactsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { data: project } = useProject(projectId);
  const { 
    artifacts, 
    epics, 
    userStories, 
    testCases, 
    bulkCreateArtifacts, 
    deleteArtifact, 
    reorderArtifacts,
    isLoading 
  } = useArtifacts(projectId);
  const { data: categories } = useQuestions();
  const { answers } = useProjectAnswers(projectId);
  const { documents } = useDocuments(projectId);

  const [activeTab, setActiveTab] = useState('epics');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingTests, setIsGeneratingTests] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [artifactToDelete, setArtifactToDelete] = useState<Artifact | null>(null);
  const [prdUploadOpen, setPrdUploadOpen] = useState(false);
  
  // Selection state for user stories
  const [selectedStoryIds, setSelectedStoryIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);

  const handleGenerateArtifacts = async () => {
    if (!projectId) return;

    // Gather context
    const documentTexts = documents.map((d) => d.extracted_text).filter(Boolean).join('\n\n');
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

Questions & Answers:
${qaContext || 'No Q&A data'}

Document Content:
${documentTexts || 'No documents'}
    `.trim();

    setIsGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke('ai-artifacts', {
        body: { projectId, projectContext, projectName: project?.name },
      });

      if (error) throw error;

      const generatedArtifacts = data.artifacts as Array<Partial<Artifact>>;
      await bulkCreateArtifacts.mutateAsync(generatedArtifacts);

      toast({
        title: 'Artifacts generated',
        description: `Generated ${generatedArtifacts.length} artifacts.`,
      });
    } catch (error) {
      console.error('Error generating artifacts:', error);
      toast({
        title: 'Error generating artifacts',
        description: 'Failed to generate artifacts. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateTestCases = async () => {
    if (!projectId || selectedStoryIds.size === 0) return;

    const selectedStories = userStories.filter(s => selectedStoryIds.has(s.id));
    
    setIsGeneratingTests(true);

    try {
      const { data, error } = await supabase.functions.invoke('generate-test-cases', {
        body: { 
          projectId, 
          userStories: selectedStories.map(s => ({
            id: s.id,
            title: s.title,
            description: s.description,
            parent_id: s.parent_id,
            content: s.content,
          })),
        },
      });

      if (error) throw error;

      const generatedTests = data.testCases as Array<Partial<Artifact>>;
      
      // Add project_id to each test case
      const testsWithProject = generatedTests.map((tc, i) => ({
        ...tc,
        project_id: projectId,
        display_order: testCases.length + i,
      }));

      await bulkCreateArtifacts.mutateAsync(testsWithProject);

      toast({
        title: 'Test cases generated',
        description: `Generated ${generatedTests.length} test cases including BVA and negative tests.`,
      });

      // Clear selection and exit selection mode
      setSelectedStoryIds(new Set());
      setSelectionMode(false);
      
      // Navigate to test cases page
      navigate(`/projects/${projectId}/test-cases`);
    } catch (error) {
      console.error('Error generating test cases:', error);
      toast({
        title: 'Error generating test cases',
        description: error instanceof Error ? error.message : 'Failed to generate test cases. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingTests(false);
    }
  };

  const handleExportCSV = () => {
    // Create Jira-compatible CSV
    const headers = ['Issue Type', 'Summary', 'Description', 'Priority', 'Story Points', 'Parent'];
    const rows = artifacts.map((a) => {
      const parent = a.parent_id ? artifacts.find((p) => p.id === a.parent_id)?.title : '';
      return [
        a.type === 'epic' ? 'Epic' : a.type === 'user_story' ? 'Story' : 'Test',
        a.title,
        a.description || '',
        (a.content as any)?.priority || 'Medium',
        (a.content as any)?.storyPoints || '',
        parent || '',
      ];
    });

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project?.name || 'artifacts'}-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: 'Export complete',
      description: 'Artifacts exported as Jira-compatible CSV.',
    });
  };

  const handleDeleteClick = (artifact: Artifact) => {
    setArtifactToDelete(artifact);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (artifactToDelete) {
      await deleteArtifact.mutateAsync(artifactToDelete.id);
      setDeleteDialogOpen(false);
      setArtifactToDelete(null);
    }
  };

  const handleReorder = (type: ArtifactType) => (reorderedArtifacts: Artifact[]) => {
    const updates = reorderedArtifacts.map((a) => ({
      id: a.id,
      display_order: a.display_order,
    }));
    reorderArtifacts.mutate(updates);
  };

  const handleSelectionChange = (id: string, selected: boolean) => {
    setSelectedStoryIds(prev => {
      const newSet = new Set(prev);
      if (selected) {
        newSet.add(id);
      } else {
        newSet.delete(id);
      }
      return newSet;
    });
  };

  const toggleSelectionMode = () => {
    setSelectionMode(prev => !prev);
    if (selectionMode) {
      setSelectedStoryIds(new Set());
    }
  };

  const selectAllStories = () => {
    setSelectedStoryIds(new Set(userStories.map(s => s.id)));
  };

  const clearSelection = () => {
    setSelectedStoryIds(new Set());
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Delivery Artifacts</h1>
          <p className="text-muted-foreground text-sm">
            Epics, user stories, and test cases
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => setPrdUploadOpen(true)}
            variant="outline"
            className="flex-1 sm:flex-none touch-manipulation"
          >
            <FileUp className="mr-2 h-4 w-4" />
            <span className="sm:hidden">Upload PRD</span>
            <span className="hidden sm:inline">Upload PRD</span>
          </Button>
          
          <Button
            onClick={handleGenerateArtifacts}
            disabled={isGenerating}
            className="gradient-primary text-primary-foreground flex-1 sm:flex-none touch-manipulation"
          >
            {isGenerating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="mr-2 h-4 w-4" />
            )}
            <span className="sm:hidden">Generate</span>
            <span className="hidden sm:inline">Generate Artifacts</span>
          </Button>
          
          <Button 
            variant="outline" 
            onClick={handleExportCSV} 
            disabled={artifacts.length === 0}
            className="touch-manipulation"
          >
            <Download className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-3 grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-2 md:gap-4 p-3 md:p-4">
            <div className="p-2 md:p-3 rounded-xl bg-primary/10">
              <Layers className="h-4 w-4 md:h-5 md:w-5 text-primary" />
            </div>
            <div>
              <p className="text-xs md:text-sm text-muted-foreground">Epics</p>
              <p className="text-lg md:text-2xl font-bold">{epics.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-2 md:gap-4 p-3 md:p-4">
            <div className="p-2 md:p-3 rounded-xl bg-accent/10">
              <BookOpen className="h-4 w-4 md:h-5 md:w-5 text-accent" />
            </div>
            <div>
              <p className="text-xs md:text-sm text-muted-foreground">Stories</p>
              <p className="text-lg md:text-2xl font-bold">{userStories.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-2 md:gap-4 p-3 md:p-4">
            <div className="p-2 md:p-3 rounded-xl bg-success/10">
              <TestTube className="h-4 w-4 md:h-5 md:w-5 text-success" />
            </div>
            <div>
              <p className="text-xs md:text-sm text-muted-foreground">Tests</p>
              <p className="text-lg md:text-2xl font-bold">{testCases.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Drag hint - hidden on mobile */}
      {artifacts.length > 0 && (
        <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg px-4 py-2">
          <GripVertical className="h-4 w-4" />
          <span>Drag items to reorder them within each category</span>
        </div>
      )}

      {/* Artifacts Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full sm:w-auto grid grid-cols-4 sm:inline-flex">
          <TabsTrigger value="tree" className="gap-1 sm:gap-2 text-xs sm:text-sm touch-manipulation">
            <GitBranch className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Tree</span>
          </TabsTrigger>
          <TabsTrigger value="epics" className="gap-1 sm:gap-2 text-xs sm:text-sm touch-manipulation">
            <Layers className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Epics</span> ({epics.length})
          </TabsTrigger>
          <TabsTrigger value="stories" className="gap-1 sm:gap-2 text-xs sm:text-sm touch-manipulation">
            <BookOpen className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Stories</span> ({userStories.length})
          </TabsTrigger>
          <TabsTrigger value="tests" className="gap-1 sm:gap-2 text-xs sm:text-sm touch-manipulation">
            <TestTube className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Tests</span> ({testCases.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tree" className="mt-4">
          <ArtifactDependencyTree artifacts={artifacts} />
        </TabsContent>

        <TabsContent value="epics" className="mt-4">
          <SortableArtifactList
            artifacts={epics}
            onReorder={handleReorder('epic')}
            onDelete={handleDeleteClick}
            emptyIcon={Layers}
            emptyTitle="No epics yet"
            emptyDescription="Generate artifacts to create epics from your project requirements."
          />
        </TabsContent>

        <TabsContent value="stories" className="mt-4 space-y-4">
          {/* Selection toolbar for user stories */}
          {userStories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 p-3 bg-muted/50 rounded-lg">
              <Button
                variant={selectionMode ? "secondary" : "outline"}
                size="sm"
                onClick={toggleSelectionMode}
                className="touch-manipulation"
              >
                <CheckSquare className="h-4 w-4 mr-2" />
                {selectionMode ? 'Exit Selection' : 'Select Stories'}
              </Button>
              
              {selectionMode && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={selectAllStories}
                    className="touch-manipulation"
                  >
                    Select All
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearSelection}
                    disabled={selectedStoryIds.size === 0}
                    className="touch-manipulation"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear
                  </Button>
                  
                  {selectedStoryIds.size > 0 && (
                    <div className="flex items-center gap-2 ml-auto">
                      <span className="text-sm text-muted-foreground">
                        {selectedStoryIds.size} selected
                      </span>
                      <Button
                        onClick={handleGenerateTestCases}
                        disabled={isGeneratingTests}
                        className="gradient-primary text-primary-foreground touch-manipulation"
                        size="sm"
                      >
                        {isGeneratingTests ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <TestTube className="mr-2 h-4 w-4" />
                        )}
                        Design Test Cases
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          
          <SortableArtifactList
            artifacts={userStories}
            onReorder={handleReorder('user_story')}
            onDelete={handleDeleteClick}
            emptyIcon={BookOpen}
            emptyTitle="No user stories yet"
            emptyDescription="Generate artifacts to create user stories."
            selectable={selectionMode}
            selectedIds={selectedStoryIds}
            onSelectionChange={handleSelectionChange}
          />
        </TabsContent>

        <TabsContent value="tests" className="mt-4">
          <SortableArtifactList
            artifacts={testCases}
            onReorder={handleReorder('test_case')}
            onDelete={handleDeleteClick}
            emptyIcon={TestTube}
            emptyTitle="No test cases yet"
            emptyDescription="Generate artifacts to create test cases."
          />
        </TabsContent>
      </Tabs>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete artifact?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{artifactToDelete?.title}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="touch-manipulation">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 touch-manipulation"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* PRD Upload Dialog */}
      {projectId && (
        <PRDUploadDialog
          open={prdUploadOpen}
          onOpenChange={setPrdUploadOpen}
          projectId={projectId}
        />
      )}
    </div>
  );
}
