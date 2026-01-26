import { useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export function usePRDRealtime(projectId: string | undefined) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const handleRealtimeEvent = useCallback(
    (payload: any) => {
      const { eventType, new: newRecord } = payload;

      // Don't show toast for own actions (we can't easily track this for PRD updates)
      // Just invalidate the query to get fresh data
      if (eventType === 'UPDATE') {
        toast({
          title: 'PRD updated',
          description: 'The PRD content has been updated.',
        });
      }

      // Invalidate the query to refetch fresh data
      queryClient.invalidateQueries({ queryKey: ['prd', projectId] });
      queryClient.invalidateQueries({ queryKey: ['prd-versions', projectId] });
    },
    [projectId, queryClient]
  );

  useEffect(() => {
    if (!projectId) return;

    let channel: RealtimeChannel;

    const setupChannel = () => {
      channel = supabase
        .channel(`prd-realtime:${projectId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'prds',
            filter: `project_id=eq.${projectId}`,
          },
          handleRealtimeEvent
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log('Subscribed to PRD realtime updates');
          }
        });
    };

    setupChannel();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [projectId, handleRealtimeEvent]);
}
