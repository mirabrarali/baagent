import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Artifact, ArtifactType, ArtifactContent } from '@/types/database';
import { toast } from '@/hooks/use-toast';

export function useArtifacts(projectId: string | undefined) {
  const queryClient = useQueryClient();

  const artifactsQuery = useQuery({
    queryKey: ['artifacts', projectId],
    queryFn: async () => {
      if (!projectId) return [];
      
      const { data, error } = await supabase
        .from('artifacts')
        .select('*')
        .eq('project_id', projectId)
        .order('display_order');

      if (error) throw error;
      return data as unknown as Artifact[];
    },
    enabled: !!projectId,
  });

  const createArtifact = useMutation({
    mutationFn: async (artifact: Partial<Artifact>) => {
      if (!projectId) throw new Error('No project ID');

      const { data, error } = await supabase
        .from('artifacts')
        .insert({
          project_id: projectId,
          type: artifact.type || 'epic',
          title: artifact.title || 'Untitled',
          description: artifact.description,
          parent_id: artifact.parent_id,
          content: artifact.content as any,
          display_order: artifact.display_order || 0,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as Artifact;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['artifacts', projectId] });
    },
    onError: (error) => {
      toast({
        title: 'Error creating artifact',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updateArtifact = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Artifact> & { id: string }) => {
      const { data, error } = await supabase
        .from('artifacts')
        .update({
          type: updates.type,
          title: updates.title,
          description: updates.description,
          parent_id: updates.parent_id,
          content: updates.content as any,
          display_order: updates.display_order,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as Artifact;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['artifacts', projectId] });
    },
    onError: (error) => {
      toast({
        title: 'Error updating artifact',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const deleteArtifact = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('artifacts')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['artifacts', projectId] });
      toast({
        title: 'Artifact deleted',
        description: 'The artifact has been removed.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error deleting artifact',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const reorderArtifacts = useMutation({
    mutationFn: async (artifacts: Array<{ id: string; display_order: number }>) => {
      // Update each artifact's display_order
      const updates = artifacts.map(({ id, display_order }) =>
        supabase
          .from('artifacts')
          .update({ display_order })
          .eq('id', id)
      );

      const results = await Promise.all(updates);
      const errors = results.filter((r) => r.error);
      
      if (errors.length > 0) {
        throw new Error('Failed to reorder some artifacts');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['artifacts', projectId] });
    },
    onError: (error) => {
      toast({
        title: 'Error reordering artifacts',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const bulkCreateArtifacts = useMutation({
    mutationFn: async (artifacts: Array<Partial<Artifact>>) => {
      if (!projectId) throw new Error('No project ID');

      const insertData = artifacts.map((a, i) => ({
        project_id: projectId,
        type: a.type || 'epic',
        title: a.title || 'Untitled',
        description: a.description,
        parent_id: a.parent_id,
        content: a.content as any,
        display_order: i,
      }));

      const { error } = await supabase
        .from('artifacts')
        .insert(insertData as any);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['artifacts', projectId] });
      toast({
        title: 'Artifacts created',
        description: 'All artifacts have been created successfully.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error creating artifacts',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Helper to get artifacts by type
  const epics = artifactsQuery.data?.filter(a => a.type === 'epic') ?? [];
  const userStories = artifactsQuery.data?.filter(a => a.type === 'user_story') ?? [];
  const testCases = artifactsQuery.data?.filter(a => a.type === 'test_case') ?? [];

  return {
    artifacts: artifactsQuery.data ?? [],
    epics,
    userStories,
    testCases,
    isLoading: artifactsQuery.isLoading,
    createArtifact,
    updateArtifact,
    deleteArtifact,
    bulkCreateArtifacts,
    reorderArtifacts,
  };
}
