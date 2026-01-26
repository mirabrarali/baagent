import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ChatMessage } from '@/types/database';
import { useAuth } from '@/contexts/AuthContext';
import { useState } from 'react';

export function useChat(projectId: string | undefined) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isStreaming, setIsStreaming] = useState(false);

  const messagesQuery = useQuery({
    queryKey: ['chat-messages', projectId],
    queryFn: async () => {
      if (!projectId) return [];
      
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at');

      if (error) throw error;
      return data as ChatMessage[];
    },
    enabled: !!projectId,
  });

  const saveMessage = useMutation({
    mutationFn: async ({ role, content }: { role: 'user' | 'assistant'; content: string }) => {
      if (!user || !projectId) throw new Error('Not authenticated or no project');

      const { data, error } = await supabase
        .from('chat_messages')
        .insert({
          project_id: projectId,
          user_id: user.id,
          role,
          content,
        })
        .select()
        .single();

      if (error) throw error;
      return data as ChatMessage;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', projectId] });
    },
  });

  const sendMessage = async (
    content: string,
    onDelta: (delta: string) => void,
    onDone: () => void
  ) => {
    if (!projectId) return;

    // Save user message
    await saveMessage.mutateAsync({ role: 'user', content });

    setIsStreaming(true);

    try {
      const messages = [
        ...(messagesQuery.data ?? []).map(m => ({
          role: m.role,
          content: m.content,
        })),
        { role: 'user', content },
      ];

      const response = await supabase.functions.invoke('ai-chat', {
        body: { messages, projectId },
      });

      if (response.error) throw response.error;

      // Handle streaming response
      const reader = response.data.getReader?.();
      if (reader) {
        const decoder = new TextDecoder();
        let fullResponse = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ') && line !== 'data: [DONE]') {
              try {
                const json = JSON.parse(line.slice(6));
                const delta = json.choices?.[0]?.delta?.content;
                if (delta) {
                  fullResponse += delta;
                  onDelta(delta);
                }
              } catch {
                // Ignore parse errors
              }
            }
          }
        }

        // Save assistant response
        if (fullResponse) {
          await saveMessage.mutateAsync({ role: 'assistant', content: fullResponse });
        }
      } else {
        // Non-streaming fallback
        const assistantContent = response.data?.content ?? response.data;
        if (assistantContent) {
          onDelta(assistantContent);
          await saveMessage.mutateAsync({ role: 'assistant', content: assistantContent });
        }
      }

      onDone();
    } catch (error) {
      console.error('Chat error:', error);
      onDone();
    } finally {
      setIsStreaming(false);
    }
  };

  const clearChat = useMutation({
    mutationFn: async () => {
      if (!projectId) throw new Error('No project ID');

      const { error } = await supabase
        .from('chat_messages')
        .delete()
        .eq('project_id', projectId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', projectId] });
    },
  });

  return {
    messages: messagesQuery.data ?? [],
    isLoading: messagesQuery.isLoading,
    isStreaming,
    sendMessage,
    clearChat,
  };
}
