import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PRD, PRDContent } from '@/types/database';
import { toast } from '@/hooks/use-toast';

export function usePRD(projectId: string | undefined) {
  const queryClient = useQueryClient();

  const prdQuery = useQuery({
    queryKey: ['prd', projectId],
    queryFn: async () => {
      if (!projectId) return null;
      
      const { data, error } = await supabase
        .from('prds')
        .select('*')
        .eq('project_id', projectId)
        .eq('is_current', true)
        .maybeSingle();

      if (error) throw error;
      return data as PRD | null;
    },
    enabled: !!projectId,
  });

  const prdVersionsQuery = useQuery({
    queryKey: ['prd-versions', projectId],
    queryFn: async () => {
      if (!projectId) return [];
      
      const { data, error } = await supabase
        .from('prds')
        .select('*')
        .eq('project_id', projectId)
        .order('version', { ascending: false });

      if (error) throw error;
      return data as PRD[];
    },
    enabled: !!projectId,
  });

  const savePRD = useMutation({
    mutationFn: async (content: PRDContent) => {
      if (!projectId) throw new Error('No project ID');

      // Get current version
      const { data: current } = await supabase
        .from('prds')
        .select('version')
        .eq('project_id', projectId)
        .eq('is_current', true)
        .maybeSingle();

      const newVersion = current ? current.version + 1 : 1;

      // Mark old version as not current
      if (current) {
        await supabase
          .from('prds')
          .update({ is_current: false })
          .eq('project_id', projectId)
          .eq('is_current', true);
      }

      // Insert new version
      const { data, error } = await supabase
        .from('prds')
        .insert({
          project_id: projectId,
          version: newVersion,
          content: content as any,
          is_current: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data as PRD;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prd', projectId] });
      queryClient.invalidateQueries({ queryKey: ['prd-versions', projectId] });
      toast({
        title: 'PRD saved',
        description: 'Your PRD has been saved as a new version.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error saving PRD',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updatePRD = useMutation({
    mutationFn: async (content: PRDContent) => {
      if (!projectId) throw new Error('No project ID');

      const { data, error } = await supabase
        .from('prds')
        .update({ content: content as any })
        .eq('project_id', projectId)
        .eq('is_current', true)
        .select()
        .single();

      if (error) throw error;
      return data as PRD;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prd', projectId] });
    },
  });

  const restoreVersion = useMutation({
    mutationFn: async (version: number) => {
      if (!projectId) throw new Error('No project ID');

      // Get the version to restore
      const { data: oldVersion, error: fetchError } = await supabase
        .from('prds')
        .select('content')
        .eq('project_id', projectId)
        .eq('version', version)
        .single();

      if (fetchError) throw fetchError;

      // Get current max version
      const { data: maxVersion } = await supabase
        .from('prds')
        .select('version')
        .eq('project_id', projectId)
        .order('version', { ascending: false })
        .limit(1)
        .single();

      const newVersion = (maxVersion?.version ?? 0) + 1;

      // Mark current as not current
      await supabase
        .from('prds')
        .update({ is_current: false })
        .eq('project_id', projectId)
        .eq('is_current', true);

      // Create new version with restored content
      const { data, error } = await supabase
        .from('prds')
        .insert({
          project_id: projectId,
          version: newVersion,
          content: oldVersion.content,
          is_current: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data as PRD;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prd', projectId] });
      queryClient.invalidateQueries({ queryKey: ['prd-versions', projectId] });
      toast({
        title: 'Version restored',
        description: 'The PRD version has been restored.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error restoring version',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    prd: prdQuery.data,
    versions: prdVersionsQuery.data ?? [],
    isLoading: prdQuery.isLoading,
    savePRD,
    updatePRD,
    restoreVersion,
  };
}
