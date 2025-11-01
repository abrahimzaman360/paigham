'use client';

// Re-export all custom hooks from the main hooks file
export * from './main';

// Main hooks file content
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts';
import type { Message, Conversation, AsyncState, SearchFilters } from '@/types';
import { MESSAGE_CONFIG, UI_CONFIG, STORAGE_KEYS } from '@/constants';
import { debounce, getFromStorage, setToStorage, unique, sortBy } from '@/utils';

// Hook for managing messages
export function useMessages(conversationId?: string) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const initialized = useRef(false);

  // Load messages from database
  const loadMessages = useCallback(async (reset = false) => {
    if (!user || !conversationId || loading) return;

    try {
      setLoading(true);
      setError(null);

      const currentPage = reset ? 1 : page;
      const offset = (currentPage - 1) * MESSAGE_CONFIG.MESSAGES_PER_PAGE;

      const { data, error: fetchError } = await supabase
        .from('messages')
        .select(`
          *,
          reactions:message_reactions(*),
          attachments:message_attachments(*)
        `)
        .eq('conversation_id', conversationId)
        .order('sent_at', { ascending: false })
        .range(offset, offset + MESSAGE_CONFIG.MESSAGES_PER_PAGE - 1);

      if (fetchError) throw fetchError;

      const newMessages = data || [];
      const totalMessages = newMessages.length;

      if (reset) {
        setMessages(newMessages);
        setPage(2);
      } else {
        setMessages(prev => [...prev, ...newMessages]);
        setPage(prev => prev + 1);
      }

      setHasMore(totalMessages === MESSAGE_CONFIG.MESSAGES_PER_PAGE);

      // Cache messages for offline use
      if (reset) {
        setToStorage(`${STORAGE_KEYS.CACHE_MESSAGES}_${conversationId}`, newMessages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load messages');
      
      // Load from cache if database fails
      if (reset) {
        const cached = getFromStorage(`${STORAGE_KEYS.CACHE_MESSAGES}_${conversationId}`, []);
        setMessages(cached);
      }
    } finally {
      setLoading(false);
    }
  }, [user, conversationId, loading, page]);

  // Send a new message
  const sendMessage = useCallback(async (content: string, replyToId?: string) => {
    if (!user || !conversationId || !content.trim()) return;

    try {
      setLoading(true);
      
      // Create message object
      const messageData = {
        id: crypto.randomUUID(),
        conversation_id: conversationId,
        sender_id: user.id,
        recipient_id: '', // Will be set by database trigger
        content: content.trim(),
        encrypted_content: '', // Will be set by encryption service
        message_type: 'text' as const,
        sent_at: new Date().toISOString(),
        reply_to_id: replyToId || null,
        is_edited: false,
        is_deleted: false,
      };

      // Insert message into database
      const { data, error } = await supabase
        .from('messages')
        .insert([messageData])
        .select()
        .single();

      if (error) throw error;

      // Add to local state
      setMessages(prev => [data, ...prev]);

      // Update conversation's last message
      await supabase
        .from('conversations')
        .update({
          last_message_id: data.id,
          last_message_at: data.sent_at,
        })
        .eq('id', conversationId);

      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [user, conversationId]);

  // Delete a message
  const deleteMessage = useCallback(async (messageId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('messages')
        .update({
          is_deleted: true,
          deleted_at: new Date().toISOString(),
        })
        .eq('id', messageId)
        .eq('sender_id', user.id);

      if (error) throw error;

      setMessages(prev => 
        prev.map(msg => 
          msg.id === messageId 
            ? { ...msg, is_deleted: true, deleted_at: new Date().toISOString() }
            : msg
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete message');
      throw err;
    }
  }, [user]);

  // Mark messages as read
  const markAsRead = useCallback(async (messageIds: string[]) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .in('id', messageIds)
        .neq('sender_id', user.id);

      if (error) throw error;

      setMessages(prev => 
        prev.map(msg => 
          messageIds.includes(msg.id) 
            ? { ...msg, read_at: new Date().toISOString() }
            : msg
        )
      );
    } catch (err) {
      console.error('Failed to mark messages as read:', err);
    }
  }, [user]);

  // Search messages
  const searchMessages = useCallback(
    debounce(async (query: string) => {
      if (!user || !query.trim()) {
        setMessages([]);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const { data, error: searchError } = await supabase
          .from('messages')
          .select(`
            *,
            reactions:message_reactions(*),
            attachments:message_attachments(*)
          `)
          .eq('conversation_id', conversationId)
          .or(`content.ilike.%${query}%,encrypted_content.ilike.%${query}%`)
          .order('sent_at', { ascending: false })
          .limit(50);

        if (searchError) throw searchError;

        setMessages(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to search messages');
      } finally {
        setLoading(false);
      }
    }, UI_CONFIG.SEARCH_DEBOUNCE_MS),
    [user, conversationId]
  );

  // Set up real-time subscription
  useEffect(() => {
    if (!user || !conversationId || initialized.current) return;

    const subscription = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMessages(prev => {
              const newMessage = payload.new as Message;
              // Don't add if it's our own message (already added optimistically)
              if (newMessage.sender_id !== user.id) {
                return [newMessage, ...prev];
              }
              return prev;
            });
          } else if (payload.eventType === 'UPDATE') {
            setMessages(prev => 
              prev.map(msg => 
                msg.id === payload.new.id ? payload.new as Message : msg
              )
            );
          } else if (payload.eventType === 'DELETE') {
            setMessages(prev => 
              prev.filter(msg => msg.id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    initialized.current = true;

    return () => {
      subscription.unsubscribe();
      initialized.current = false;
    };
  }, [user, conversationId]);

  // Load initial messages
  useEffect(() => {
    if (conversationId && user && !initialized.current) {
      loadMessages(true);
    }
  }, [conversationId, user, loadMessages]);

  return {
    messages,
    loading,
    error,
    hasMore,
    sendMessage,
    deleteMessage,
    markAsRead,
    searchMessages,
    loadMore: () => loadMessages(false),
    refresh: () => loadMessages(true),
  };
}

// Hook for managing conversations
export function useConversations() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load conversations
  const loadConversations = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('conversations')
        .select(`
          *,
          participant_1:profiles!conversations_participant_1_id_fkey(*),
          participant_2:profiles!conversations_participant_2_id_fkey(*),
          last_message:messages(*)
        `)
        .or(`participant_1_id.eq.${user.id},participant_2_id.eq.${user.id}`)
        .order('updated_at', { ascending: false });

      if (fetchError) throw fetchError;

      // Process conversations to add computed fields
      const processedConversations = (data || []).map(conv => ({
        ...conv,
        other_participant: conv.participant_1_id === user.id 
          ? conv.participant_2 
          : conv.participant_1,
        last_message: conv.last_message?.[0] || null,
      }));

      setConversations(processedConversations);

      // Cache conversations
      setToStorage(STORAGE_KEYS.CACHE_CONVERSATIONS, processedConversations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversations');
      
      // Load from cache if database fails
      const cached = getFromStorage(STORAGE_KEYS.CACHE_CONVERSATIONS, []);
      setConversations(cached);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Create new conversation
  const createConversation = useCallback(async (participantId: string) => {
    if (!user) return null;

    try {
      setLoading(true);

      // Check if conversation already exists
      const existing = conversations.find(conv => 
        (conv.participant_1_id === user.id && conv.participant_2_id === participantId) ||
        (conv.participant_1_id === participantId && conv.participant_2_id === user.id)
      );

      if (existing) return existing;

      // Create new conversation
      const { data, error } = await supabase
        .from('conversations')
        .insert([
          {
            id: crypto.randomUUID(),
            participant_1_id: user.id,
            participant_2_id: participantId,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setConversations(prev => [data, ...prev]);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create conversation');
      return null;
    } finally {
      setLoading(false);
    }
  }, [user, conversations]);

  // Archive conversation
  const archiveConversation = useCallback(async (conversationId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('conversations')
        .update({ is_archived: true })
        .eq('id', conversationId);

      if (error) throw error;

      setConversations(prev => 
        prev.map(conv => 
          conv.id === conversationId 
            ? { ...conv, is_archived: true }
            : conv
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to archive conversation');
      throw err;
    }
  }, [user]);

  // Pin conversation
  const pinConversation = useCallback(async (conversationId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('conversations')
        .update({ is_pinned: true })
        .eq('id', conversationId);

      if (error) throw error;

      setConversations(prev => 
        prev.map(conv => 
          conv.id === conversationId 
            ? { ...conv, is_pinned: true }
            : conv
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to pin conversation');
      throw err;
    }
  }, [user]);

  // Search conversations
  const searchConversations = useCallback(
    debounce((query: string) => {
      if (!query.trim()) {
        loadConversations();
        return;
      }

      const filtered = conversations.filter(conv => 
        conv.other_participant?.username?.toLowerCase().includes(query.toLowerCase()) ||
        conv.last_message?.content?.toLowerCase().includes(query.toLowerCase())
      );

      setConversations(filtered);
    }, UI_CONFIG.SEARCH_DEBOUNCE_MS),
    [conversations, loadConversations]
  );

  // Set up real-time subscription
  useEffect(() => {
    if (!user) return;

    const subscription = supabase
      .channel('conversations')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations',
        },
        () => {
          // Reload conversations when changes occur
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [user, loadConversations]);

  // Load initial conversations
  useEffect(() => {
    if (user) {
      loadConversations();
    }
  }, [user, loadConversations]);

  return {
    conversations,
    loading,
    error,
    createConversation,
    archiveConversation,
    pinConversation,
    searchConversations,
    refresh: loadConversations,
  };
}

// Hook for managing local storage
export function useLocalStorage<T>(key: string, defaultValue: T) {
  const [value, setValue] = useState<T>(() => 
    getFromStorage(key, defaultValue)
  );

  const updateValue = useCallback((newValue: T | ((prev: T) => T)) => {
    setValue(prev => {
      const updated = newValue instanceof Function ? newValue(prev) : newValue;
      setToStorage(key, updated);
      return updated;
    });
  }, [key]);

  return [value, updateValue] as const;
}

// Hook for managing online status
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const updateStatus = () => setIsOnline(navigator.onLine);
    
    updateStatus();
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    
    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, []);

  return isOnline;
}

// Hook for handling pagination
export function usePagination<T>(data: T[], itemsPerPage: number = 10) {
  const [currentPage, setCurrentPage] = useState(1);
  
  const totalPages = Math.ceil(data.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentData = data.slice(startIndex, endIndex);

  const goToPage = useCallback((page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  }, [totalPages]);

  const nextPage = useCallback(() => {
    goToPage(currentPage + 1);
  }, [currentPage, goToPage]);

  const prevPage = useCallback(() => {
    goToPage(currentPage - 1);
  }, [currentPage, goToPage]);

  const reset = useCallback(() => {
    setCurrentPage(1);
  }, []);

  return {
    currentPage,
    totalPages,
    currentData,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
    goToPage,
    nextPage,
    prevPage,
    reset,
  };
}
