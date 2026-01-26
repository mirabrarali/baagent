import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

export interface PRDComment {
  id: string;
  prd_id: string;
  user_id: string;
  section_key: string;
  content: string;
  is_resolved: boolean;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
}

export function usePRDComments(prdId: string | undefined) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const commentsQuery = useQuery({
    queryKey: ['prd-comments', prdId],
    queryFn: async () => {
      if (!prdId) return [];

      const { data, error } = await supabase
        .from('prd_comments')
        .select('*')
        .eq('prd_id', prdId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data as PRDComment[];
    },
    enabled: !!prdId,
  });

  const addComment = useMutation({
    mutationFn: async ({
      sectionKey,
      content,
      parentId,
    }: {
      sectionKey: string;
      content: string;
      parentId?: string;
    }) => {
      if (!prdId || !user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('prd_comments')
        .insert({
          prd_id: prdId,
          user_id: user.id,
          section_key: sectionKey,
          content,
          parent_id: parentId || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data as PRDComment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prd-comments', prdId] });
      toast({
        title: 'Comment added',
        description: 'Your comment has been added.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error adding comment',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updateComment = useMutation({
    mutationFn: async ({ id, content }: { id: string; content: string }) => {
      const { data, error } = await supabase
        .from('prd_comments')
        .update({ content })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as PRDComment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prd-comments', prdId] });
    },
  });

  const resolveComment = useMutation({
    mutationFn: async ({ id, isResolved }: { id: string; isResolved: boolean }) => {
      const { data, error } = await supabase
        .from('prd_comments')
        .update({ is_resolved: isResolved })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as PRDComment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prd-comments', prdId] });
      toast({
        title: 'Comment updated',
        description: 'Comment status has been updated.',
      });
    },
  });

  const deleteComment = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prd_comments').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prd-comments', prdId] });
      toast({
        title: 'Comment deleted',
        description: 'The comment has been removed.',
      });
    },
  });

  // Group comments by section
  const commentsBySection = (commentsQuery.data ?? []).reduce(
    (acc, comment) => {
      if (!acc[comment.section_key]) {
        acc[comment.section_key] = [];
      }
      acc[comment.section_key].push(comment);
      return acc;
    },
    {} as Record<string, PRDComment[]>
  );

  return {
    comments: commentsQuery.data ?? [],
    commentsBySection,
    isLoading: commentsQuery.isLoading,
    addComment,
    updateComment,
    resolveComment,
    deleteComment,
  };
}
