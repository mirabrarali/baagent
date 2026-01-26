import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { QuestionCategory, Question, ProjectAnswer, ConfidenceLevel } from '@/types/database';
import { toast } from '@/hooks/use-toast';

export interface QuestionWithAnswer extends Question {
  answer?: ProjectAnswer;
}

export interface CategoryWithQuestions extends QuestionCategory {
  questions: QuestionWithAnswer[];
}

export function useQuestions() {
  return useQuery({
    queryKey: ['questions'],
    queryFn: async () => {
      const { data: categories, error: catError } = await supabase
        .from('question_categories')
        .select('*')
        .order('display_order');

      if (catError) throw catError;

      const { data: questions, error: qError } = await supabase
        .from('questions')
        .select('*')
        .order('display_order');

      if (qError) throw qError;

      return (categories as QuestionCategory[]).map(cat => ({
        ...cat,
        questions: (questions as Question[]).filter(q => q.category_id === cat.id),
      })) as CategoryWithQuestions[];
    },
  });
}

export function useProjectAnswers(projectId: string | undefined) {
  const queryClient = useQueryClient();

  const answersQuery = useQuery({
    queryKey: ['project-answers', projectId],
    queryFn: async () => {
      if (!projectId) return [];
      
      const { data, error } = await supabase
        .from('project_answers')
        .select('*')
        .eq('project_id', projectId);

      if (error) throw error;
      return data as ProjectAnswer[];
    },
    enabled: !!projectId,
  });

  const saveAnswer = useMutation({
    mutationFn: async ({
      questionId,
      answer,
      aiGeneratedAnswer,
      confidence,
      isEdited,
    }: {
      questionId: string;
      answer?: string;
      aiGeneratedAnswer?: string;
      confidence?: ConfidenceLevel;
      isEdited?: boolean;
    }) => {
      if (!projectId) throw new Error('No project ID');

      const { data, error } = await supabase
        .from('project_answers')
        .upsert({
          project_id: projectId,
          question_id: questionId,
          answer,
          ai_generated_answer: aiGeneratedAnswer,
          confidence,
          is_edited: isEdited ?? false,
        }, {
          onConflict: 'project_id,question_id',
        })
        .select()
        .single();

      if (error) throw error;
      return data as ProjectAnswer;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-answers', projectId] });
    },
    onError: (error) => {
      toast({
        title: 'Error saving answer',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const bulkSaveAnswers = useMutation({
    mutationFn: async (answers: Array<{
      questionId: string;
      answer?: string;
      aiGeneratedAnswer?: string;
      confidence?: ConfidenceLevel;
    }>) => {
      if (!projectId) throw new Error('No project ID');

      const upsertData = answers.map(a => ({
        project_id: projectId,
        question_id: a.questionId,
        answer: a.answer,
        ai_generated_answer: a.aiGeneratedAnswer,
        confidence: a.confidence,
        is_edited: false,
      }));

      const { error } = await supabase
        .from('project_answers')
        .upsert(upsertData, {
          onConflict: 'project_id,question_id',
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-answers', projectId] });
      toast({
        title: 'Answers saved',
        description: 'AI-generated answers have been saved.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error saving answers',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    answers: answersQuery.data ?? [],
    isLoading: answersQuery.isLoading,
    saveAnswer,
    bulkSaveAnswers,
  };
}
