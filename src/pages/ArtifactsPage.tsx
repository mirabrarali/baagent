import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useProject } from '@/hooks/useProjects';
import { useArtifacts } from '@/hooks/useArtifacts';
import { useQuestions, useProjectAnswers } from '@/hooks/useQuestions';
import { useDocuments } from '@/hooks/useDocuments';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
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
import { supabase } from '@/integrations/supabase/client';
import {
  Package,
  Loader2,
  Plus,
  Download,
  Trash2,
  Wand2,
  Layers,
  BookOpen,
  TestTube,
} from 'lucide-react';
import { Artifact, ArtifactType } from '@/types/database';
import { toast } from '@/hooks/use-toast';

export default function ArtifactsPage() {
  const { projectId } = useParams();
  const { data: project } = useProject(projectId);
  const { artifacts, epics, userStories, testCases, bulkCreateArtifacts, deleteArtifact, isLoading } = useArtifacts(projectId);
  const { data: categories } = useQuestions();
  const { answers } = useProjectAnswers(projectId);
  const { documents } = useDocuments(projectId);

  const [activeTab, setActiveTab] = useState('epics');
  const [isGenerating, setIsGenerating] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [artifactToDelete, setArtifactToDelete] = useState<Artifact | null>(null);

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
        body: { projectContext, projectName: project?.name },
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

  const handleDelete = async () => {
    if (artifactToDelete) {
      await deleteArtifact.mutateAsync(artifactToDelete.id);
      setDeleteDialogOpen(false);
      setArtifactToDelete(null);
    }
  };

  const renderArtifactCard = (artifact: Artifact) => {
    const content = artifact.content as any;
    return (
      <AccordionItem key={artifact.id} value={artifact.id} className="border rounded-lg px-4 mb-2">
        <AccordionTrigger className="hover:no-underline">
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
                onClick={() => {
                  setArtifactToDelete(artifact);
                  setDeleteDialogOpen(true);
                }}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Delete
              </Button>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Delivery Artifacts</h1>
          <p className="text-muted-foreground">
            Epics, user stories, and test cases
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleGenerateArtifacts}
            disabled={isGenerating}
            className="gradient-primary text-primary-foreground"
          >
            {isGenerating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="mr-2 h-4 w-4" />
            )}
            Generate Artifacts
          </Button>
          
          <Button variant="outline" onClick={handleExportCSV} disabled={artifacts.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="p-3 rounded-xl bg-primary/10">
              <Layers className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Epics</p>
              <p className="text-2xl font-bold">{epics.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="p-3 rounded-xl bg-accent/10">
              <BookOpen className="h-5 w-5 text-accent" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">User Stories</p>
              <p className="text-2xl font-bold">{userStories.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="p-3 rounded-xl bg-success/10">
              <TestTube className="h-5 w-5 text-success" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Test Cases</p>
              <p className="text-2xl font-bold">{testCases.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Artifacts Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="epics" className="gap-2">
            <Layers className="h-4 w-4" />
            Epics ({epics.length})
          </TabsTrigger>
          <TabsTrigger value="stories" className="gap-2">
            <BookOpen className="h-4 w-4" />
            User Stories ({userStories.length})
          </TabsTrigger>
          <TabsTrigger value="tests" className="gap-2">
            <TestTube className="h-4 w-4" />
            Test Cases ({testCases.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="epics" className="mt-4">
          {epics.length > 0 ? (
            <Accordion type="multiple" className="space-y-2">
              {epics.map(renderArtifactCard)}
            </Accordion>
          ) : (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Layers className="h-8 w-8 text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-2">No epics yet</h3>
                <p className="text-muted-foreground mb-4">
                  Generate artifacts to create epics from your project requirements.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="stories" className="mt-4">
          {userStories.length > 0 ? (
            <Accordion type="multiple" className="space-y-2">
              {userStories.map(renderArtifactCard)}
            </Accordion>
          ) : (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <BookOpen className="h-8 w-8 text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-2">No user stories yet</h3>
                <p className="text-muted-foreground">
                  Generate artifacts to create user stories.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="tests" className="mt-4">
          {testCases.length > 0 ? (
            <Accordion type="multiple" className="space-y-2">
              {testCases.map(renderArtifactCard)}
            </Accordion>
          ) : (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <TestTube className="h-8 w-8 text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-2">No test cases yet</h3>
                <p className="text-muted-foreground">
                  Generate artifacts to create test cases.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete artifact?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{artifactToDelete?.title}".
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
