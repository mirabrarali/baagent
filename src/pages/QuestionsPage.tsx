import React, { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useProject } from '@/hooks/useProjects';
import { useQuestions, useProjectAnswers, CategoryWithQuestions } from '@/hooks/useQuestions';
import { useDocuments } from '@/hooks/useDocuments';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import {
  HelpCircle,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Wand2,
} from 'lucide-react';
import { ConfidenceLevel, ProjectAnswer } from '@/types/database';
import { toast } from '@/hooks/use-toast';

export default function QuestionsPage() {
  const { projectId } = useParams();
  const { data: project } = useProject(projectId);
  const { data: categories, isLoading: isLoadingQuestions } = useQuestions();
  const { answers, saveAnswer, bulkSaveAnswers } = useProjectAnswers(projectId);
  const { documents } = useDocuments(projectId);

  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [editingAnswers, setEditingAnswers] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState(false);

  // Map answers by question ID
  const answerMap = useMemo(() => {
    const map: Record<string, ProjectAnswer> = {};
    answers.forEach((a) => {
      map[a.question_id] = a;
    });
    return map;
  }, [answers]);

  // Calculate progress
  const totalQuestions = categories?.reduce((sum, cat) => sum + cat.questions.length, 0) ?? 0;
  const answeredQuestions = answers.filter((a) => a.answer || a.ai_generated_answer).length;
  const progressPercent = totalQuestions > 0 ? (answeredQuestions / totalQuestions) * 100 : 0;

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const handleAnswerChange = (questionId: string, value: string) => {
    setEditingAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSaveAnswer = async (questionId: string) => {
    const answer = editingAnswers[questionId];
    await saveAnswer.mutateAsync({
      questionId,
      answer,
      isEdited: true,
    });
    setEditingAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  };

  const handleGenerateAnswers = async () => {
    if (!projectId || !categories) return;

    // Gather project context
    const documentTexts = documents.map((d) => d.extracted_text).filter(Boolean).join('\n\n');
    const projectContext = `
Project: ${project?.name || 'Untitled'}
Domain: ${project?.domain || 'Not specified'}
Description: ${project?.description || 'Not provided'}
Problem Statement: ${project?.problem_statement || 'Not provided'}
Target Users: ${project?.target_users || 'Not specified'}
Constraints: ${project?.constraints || 'None specified'}
Timeline: ${project?.timeline_goal || 'Not specified'}

Document Content:
${documentTexts || 'No documents uploaded'}
    `.trim();

    // Get all unanswered questions
    const unansweredQuestions = categories.flatMap((cat) =>
      cat.questions
        .filter((q) => !answerMap[q.id]?.answer && !answerMap[q.id]?.ai_generated_answer)
        .map((q) => ({ id: q.id, text: q.question_text, category: cat.name }))
    );

    if (unansweredQuestions.length === 0) {
      toast({
        title: 'All questions answered',
        description: 'All questions already have answers.',
      });
      return;
    }

    setIsGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke('ai-questions', {
        body: {
          projectContext,
          questions: unansweredQuestions,
        },
      });

      if (error) throw error;

      // Save AI-generated answers
      const generatedAnswers = data.answers as Array<{
        questionId: string;
        answer: string;
        confidence: ConfidenceLevel;
      }>;

      await bulkSaveAnswers.mutateAsync(
        generatedAnswers.map((a) => ({
          questionId: a.questionId,
          aiGeneratedAnswer: a.answer,
          confidence: a.confidence,
        }))
      );

      toast({
        title: 'Answers generated',
        description: `AI generated answers for ${generatedAnswers.length} questions.`,
      });
    } catch (error) {
      console.error('Error generating answers:', error);
      toast({
        title: 'Error generating answers',
        description: 'Failed to generate AI answers. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const getConfidenceBadge = (confidence?: ConfidenceLevel | null) => {
    if (!confidence) return null;
    const colors = {
      high: 'bg-success/10 text-success border-success/20',
      medium: 'bg-warning/10 text-warning border-warning/20',
      low: 'bg-destructive/10 text-destructive border-destructive/20',
    };
    return (
      <Badge variant="outline" className={`${colors[confidence]} text-xs`}>
        {confidence} confidence
      </Badge>
    );
  };

  if (isLoadingQuestions) {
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
          <h1 className="text-2xl font-bold tracking-tight">Question Wizard</h1>
          <p className="text-muted-foreground">
            Answer questions to build a comprehensive PRD
          </p>
        </div>
        <Button
          onClick={handleGenerateAnswers}
          disabled={isGenerating}
          className="gradient-primary text-primary-foreground"
        >
          {isGenerating ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Wand2 className="mr-2 h-4 w-4" />
          )}
          Auto-fill with AI
        </Button>
      </div>

      {/* Progress Card */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Progress</span>
            <span className="text-sm text-muted-foreground">
              {answeredQuestions} / {totalQuestions} questions answered
            </span>
          </div>
          <Progress value={progressPercent} className="h-2" />
        </CardContent>
      </Card>

      {/* Categories */}
      <div className="space-y-4">
        {categories?.map((category) => {
          const isExpanded = expandedCategories.has(category.id);
          const categoryAnswered = category.questions.filter(
            (q) => answerMap[q.id]?.answer || answerMap[q.id]?.ai_generated_answer
          ).length;
          const categoryTotal = category.questions.length;

          return (
            <Card key={category.id} className="overflow-hidden">
              <div
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => toggleCategory(category.id)}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <HelpCircle className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{category.name}</h3>
                    <p className="text-sm text-muted-foreground">{category.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">
                    {categoryAnswered}/{categoryTotal}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="border-t border-border">
                  {category.questions.map((question, idx) => {
                    const answer = answerMap[question.id];
                    const editingValue = editingAnswers[question.id];
                    const currentValue =
                      editingValue ?? answer?.answer ?? answer?.ai_generated_answer ?? '';
                    const hasAnswer = !!answer?.answer || !!answer?.ai_generated_answer;
                    const isEditing = editingValue !== undefined;

                    return (
                      <div
                        key={question.id}
                        className={`p-4 ${idx !== 0 ? 'border-t border-border/50' : ''}`}
                      >
                        <div className="flex items-start gap-3 mb-3">
                          <div className="mt-0.5">
                            {hasAnswer ? (
                              <CheckCircle2 className="h-5 w-5 text-success" />
                            ) : question.is_required ? (
                              <AlertCircle className="h-5 w-5 text-warning" />
                            ) : (
                              <div className="h-5 w-5 rounded-full border-2 border-muted-foreground/30" />
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-medium">{question.question_text}</p>
                              {question.is_required && (
                                <Badge variant="outline" className="text-xs">
                                  Required
                                </Badge>
                              )}
                            </div>
                            {question.description && (
                              <p className="text-sm text-muted-foreground mb-3">
                                {question.description}
                              </p>
                            )}
                            <div className="space-y-2">
                              <Textarea
                                placeholder="Enter your answer..."
                                value={currentValue}
                                onChange={(e) =>
                                  handleAnswerChange(question.id, e.target.value)
                                }
                                rows={3}
                                className="resize-none"
                              />
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {answer?.ai_generated_answer && !answer?.is_edited && (
                                    <Badge
                                      variant="outline"
                                      className="bg-primary/10 text-primary border-primary/20 text-xs"
                                    >
                                      <Sparkles className="mr-1 h-3 w-3" />
                                      AI Generated
                                    </Badge>
                                  )}
                                  {getConfidenceBadge(answer?.confidence)}
                                </div>
                                {isEditing && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleSaveAnswer(question.id)}
                                    disabled={saveAnswer.isPending}
                                  >
                                    {saveAnswer.isPending && (
                                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                    )}
                                    Save
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
