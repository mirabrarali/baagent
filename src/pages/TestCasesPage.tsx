import React, { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useProject } from '@/hooks/useProjects';
import { useArtifacts } from '@/hooks/useArtifacts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Loader2, TestTube, Layers, BookOpen, Trash2, Filter, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { Artifact } from '@/types/database';
import { cn } from '@/lib/utils';

export default function TestCasesPage() {
  const { projectId } = useParams();
  const { data: project } = useProject(projectId);
  const { artifacts, epics, userStories, testCases, deleteArtifact, isLoading } = useArtifacts(projectId);
  
  const [filterBy, setFilterBy] = useState<'all' | 'epic' | 'story'>('all');
  const [selectedParentId, setSelectedParentId] = useState<string>('all');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [testToDelete, setTestToDelete] = useState<Artifact | null>(null);

  // Get test case type icon and color
  const getTestTypeStyles = (testType: string) => {
    switch (testType) {
      case 'positive':
        return { icon: CheckCircle2, color: 'text-success', bg: 'bg-success/10' };
      case 'negative':
        return { icon: XCircle, color: 'text-destructive', bg: 'bg-destructive/10' };
      case 'boundary':
        return { icon: AlertTriangle, color: 'text-warning', bg: 'bg-warning/10' };
      default:
        return { icon: TestTube, color: 'text-muted-foreground', bg: 'bg-muted' };
    }
  };

  // Filter test cases based on selection
  const filteredTestCases = useMemo(() => {
    if (filterBy === 'all' || selectedParentId === 'all') {
      return testCases;
    }

    if (filterBy === 'story') {
      return testCases.filter(tc => tc.parent_id === selectedParentId);
    }

    if (filterBy === 'epic') {
      // Get all user stories under this epic
      const storyIds = userStories
        .filter(s => s.parent_id === selectedParentId)
        .map(s => s.id);
      return testCases.filter(tc => storyIds.includes(tc.parent_id || ''));
    }

    return testCases;
  }, [testCases, filterBy, selectedParentId, userStories]);

  // Group test cases by their parent user story
  const groupedTestCases = useMemo(() => {
    const groups: Record<string, { story: Artifact | null; tests: Artifact[] }> = {};
    
    filteredTestCases.forEach(tc => {
      const parentId = tc.parent_id || 'orphan';
      if (!groups[parentId]) {
        const story = userStories.find(s => s.id === parentId) || null;
        groups[parentId] = { story, tests: [] };
      }
      groups[parentId].tests.push(tc);
    });

    return groups;
  }, [filteredTestCases, userStories]);

  const handleDeleteClick = (test: Artifact) => {
    setTestToDelete(test);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (testToDelete) {
      await deleteArtifact.mutateAsync(testToDelete.id);
      setDeleteDialogOpen(false);
      setTestToDelete(null);
    }
  };

  // Count by test type
  const testTypeCounts = useMemo(() => {
    const counts = { positive: 0, negative: 0, boundary: 0 };
    filteredTestCases.forEach(tc => {
      const testType = (tc.content as any)?.testType as string;
      if (testType && counts.hasOwnProperty(testType)) {
        counts[testType as keyof typeof counts]++;
      }
    });
    return counts;
  }, [filteredTestCases]);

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
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Test Cases</h1>
          <p className="text-muted-foreground text-sm">
            View and manage test cases for {project?.name || 'this project'}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-2 md:gap-4 p-3 md:p-4">
            <div className="p-2 md:p-3 rounded-xl bg-primary/10">
              <TestTube className="h-4 w-4 md:h-5 md:w-5 text-primary" />
            </div>
            <div>
              <p className="text-xs md:text-sm text-muted-foreground">Total</p>
              <p className="text-lg md:text-2xl font-bold">{filteredTestCases.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-2 md:gap-4 p-3 md:p-4">
            <div className="p-2 md:p-3 rounded-xl bg-success/10">
              <CheckCircle2 className="h-4 w-4 md:h-5 md:w-5 text-success" />
            </div>
            <div>
              <p className="text-xs md:text-sm text-muted-foreground">Positive</p>
              <p className="text-lg md:text-2xl font-bold">{testTypeCounts.positive}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-2 md:gap-4 p-3 md:p-4">
            <div className="p-2 md:p-3 rounded-xl bg-warning/10">
              <AlertTriangle className="h-4 w-4 md:h-5 md:w-5 text-warning" />
            </div>
            <div>
              <p className="text-xs md:text-sm text-muted-foreground">Boundary</p>
              <p className="text-lg md:text-2xl font-bold">{testTypeCounts.boundary}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-2 md:gap-4 p-3 md:p-4">
            <div className="p-2 md:p-3 rounded-xl bg-destructive/10">
              <XCircle className="h-4 w-4 md:h-5 md:w-5 text-destructive" />
            </div>
            <div>
              <p className="text-xs md:text-sm text-muted-foreground">Negative</p>
              <p className="text-lg md:text-2xl font-bold">{testTypeCounts.negative}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Filter by:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={filterBy} onValueChange={(v) => {
                setFilterBy(v as 'all' | 'epic' | 'story');
                setSelectedParentId('all');
              }}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Filter type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Test Cases</SelectItem>
                  <SelectItem value="epic">By Epic</SelectItem>
                  <SelectItem value="story">By User Story</SelectItem>
                </SelectContent>
              </Select>

              {filterBy === 'epic' && (
                <Select value={selectedParentId} onValueChange={setSelectedParentId}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Select epic" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Epics</SelectItem>
                    {epics.map(epic => (
                      <SelectItem key={epic.id} value={epic.id}>
                        <div className="flex items-center gap-2">
                          <Layers className="h-3 w-3" />
                          <span className="truncate">{epic.title}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {filterBy === 'story' && (
                <Select value={selectedParentId} onValueChange={setSelectedParentId}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Select story" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Stories</SelectItem>
                    {userStories.map(story => (
                      <SelectItem key={story.id} value={story.id}>
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-3 w-3" />
                          <span className="truncate">{story.title}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Test Cases List */}
      {filteredTestCases.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <TestTube className="h-8 w-8 text-muted-foreground mb-4" />
            <h3 className="font-semibold mb-2">No test cases yet</h3>
            <p className="text-muted-foreground text-sm">
              Select user stories from the Artifacts page and click "Design Test Cases" to generate them.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedTestCases).map(([parentId, { story, tests }]) => (
            <Card key={parentId}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary" />
                  {story?.title || 'Unlinked Test Cases'}
                  <Badge variant="secondary" className="ml-auto">
                    {tests.length} test{tests.length !== 1 ? 's' : ''}
                  </Badge>
                </CardTitle>
                {story?.description && (
                  <p className="text-sm text-muted-foreground">{story.description}</p>
                )}
              </CardHeader>
              <CardContent>
                <Accordion type="multiple" className="space-y-2">
                  {tests.map((test) => {
                    const content = test.content as any;
                    const testType = content?.testType || 'positive';
                    const styles = getTestTypeStyles(testType);
                    const Icon = styles.icon;

                    return (
                      <AccordionItem
                        key={test.id}
                        value={test.id}
                        className="border rounded-lg px-4"
                      >
                        <AccordionTrigger className="hover:no-underline py-3">
                          <div className="flex items-center gap-3 text-left flex-1">
                            <div className={cn("p-1.5 rounded", styles.bg)}>
                              <Icon className={cn("h-4 w-4", styles.color)} />
                            </div>
                            <span className="font-medium flex-1">{test.title}</span>
                            <Badge variant="outline" className="capitalize">
                              {testType}
                            </Badge>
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
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-2 pb-4">
                          <div className="space-y-4">
                            {test.description && (
                              <p className="text-sm text-muted-foreground">{test.description}</p>
                            )}

                            {content?.testSteps?.length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium mb-2">Test Steps</h4>
                                <ol className="text-sm space-y-1 list-decimal list-inside text-muted-foreground">
                                  {content.testSteps.map((step: string, i: number) => (
                                    <li key={i}>{step}</li>
                                  ))}
                                </ol>
                              </div>
                            )}

                            {content?.expectedResult && (
                              <div>
                                <h4 className="text-sm font-medium mb-1">Expected Result</h4>
                                <p className="text-sm text-muted-foreground">{content.expectedResult}</p>
                              </div>
                            )}

                            <div className="flex justify-end pt-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDeleteClick(test)}
                              >
                                <Trash2 className="h-4 w-4 mr-1" />
                                Delete
                              </Button>
                            </div>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete test case?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{testToDelete?.title}".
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
    </div>
  );
}
