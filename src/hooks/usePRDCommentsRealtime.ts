import { useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export function usePRDCommentsRealtime(prdId: string | undefined) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const handleRealtimeEvent = useCallback(
    (payload: any) => {
      const { eventType, new: newRecord, old: oldRecord } = payload;

      // Don't show toast for own actions
      const isOwnAction = newRecord?.user_id === user?.id || oldRecord?.user_id === user?.id;

      switch (eventType) {
        case 'INSERT':
          if (!isOwnAction) {
            toast({
              title: 'New comment',
              description: 'A team member added a new comment.',
            });
          }
          break;
        case 'UPDATE':
          if (!isOwnAction && oldRecord?.is_resolved !== newRecord?.is_resolved) {
            toast({
              title: newRecord.is_resolved ? 'Comment resolved' : 'Comment reopened',
              description: 'A team member updated a comment status.',
            });
          }
          break;
        case 'DELETE':
          if (!isOwnAction) {
            toast({
              title: 'Comment deleted',
              description: 'A team member removed a comment.',
            });
          }
          break;
      }

      // Invalidate the query to refetch fresh data
      queryClient.invalidateQueries({ queryKey: ['prd-comments', prdId] });
    },
    [prdId, queryClient, user?.id]
  );

  useEffect(() => {
    if (!prdId) return;

    let channel: RealtimeChannel;

    const setupChannel = () => {
      channel = supabase
        .channel(`prd-comments-realtime:${prdId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'prd_comments',
            filter: `prd_id=eq.${prdId}`,
          },
          handleRealtimeEvent
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log('Subscribed to PRD comments realtime updates');
          }
        });
    };

    setupChannel();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [prdId, handleRealtimeEvent]);
}
