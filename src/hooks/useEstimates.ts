import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Estimate, ResourceRate } from '@/types/database';
import { toast } from '@/hooks/use-toast';

export function useEstimates(projectId: string | undefined) {
  const queryClient = useQueryClient();

  const estimatesQuery = useQuery({
    queryKey: ['estimates', projectId],
    queryFn: async () => {
      if (!projectId) return [];
      
      const { data, error } = await supabase
        .from('estimates')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at');

      if (error) throw error;
      return data as Estimate[];
    },
    enabled: !!projectId,
  });

  const resourceRatesQuery = useQuery({
    queryKey: ['resource-rates', projectId],
    queryFn: async () => {
      if (!projectId) return [];
      
      const { data, error } = await supabase
        .from('resource_rates')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at');

      if (error) throw error;
      return data as ResourceRate[];
    },
    enabled: !!projectId,
  });

  const createEstimate = useMutation({
    mutationFn: async (estimate: Partial<Estimate>) => {
      if (!projectId) throw new Error('No project ID');

      const { data, error } = await supabase
        .from('estimates')
        .insert({
          project_id: projectId,
          feature_name: estimate.feature_name || 'Untitled',
          effort_hours: estimate.effort_hours || 0,
          hourly_rate: estimate.hourly_rate || 0,
          artifact_id: estimate.artifact_id,
          notes: estimate.notes,
        })
        .select()
        .single();

      if (error) throw error;
      return data as Estimate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estimates', projectId] });
    },
    onError: (error) => {
      toast({
        title: 'Error creating estimate',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updateEstimate = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Estimate> & { id: string }) => {
      const { data, error } = await supabase
        .from('estimates')
        .update({
          feature_name: updates.feature_name,
          effort_hours: updates.effort_hours,
          hourly_rate: updates.hourly_rate,
          artifact_id: updates.artifact_id,
          notes: updates.notes,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as Estimate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estimates', projectId] });
    },
  });

  const deleteEstimate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('estimates')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estimates', projectId] });
    },
  });

  const saveResourceRate = useMutation({
    mutationFn: async (rate: Partial<ResourceRate>) => {
      if (!projectId) throw new Error('No project ID');

      const { data, error } = await supabase
        .from('resource_rates')
        .upsert({
          id: rate.id,
          project_id: projectId,
          resource_type: rate.resource_type || 'Developer',
          hourly_rate: rate.hourly_rate || 0,
        })
        .select()
        .single();

      if (error) throw error;
      return data as ResourceRate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resource-rates', projectId] });
    },
  });

  const deleteResourceRate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('resource_rates')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resource-rates', projectId] });
    },
  });

  // Calculate totals
  const totalHours = estimatesQuery.data?.reduce((sum, e) => sum + Number(e.effort_hours), 0) ?? 0;
  const totalCost = estimatesQuery.data?.reduce((sum, e) => sum + (Number(e.effort_hours) * Number(e.hourly_rate)), 0) ?? 0;

  return {
    estimates: estimatesQuery.data ?? [],
    resourceRates: resourceRatesQuery.data ?? [],
    totalHours,
    totalCost,
    isLoading: estimatesQuery.isLoading,
    createEstimate,
    updateEstimate,
    deleteEstimate,
    saveResourceRate,
    deleteResourceRate,
  };
}
