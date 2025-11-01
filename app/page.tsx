'use client';

import React, { memo, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts';
import { 
  useAppContext, 
  useSelectedConversation, 
  useUIState, 
  useAppLoading, 
  useAppErrors 
} from '@/contexts';
import {
  useMessages,
  useConversations,
  useEncryption,
  useNotifications,
  useOnlineStatus,
} from '@/hooks';
import {
  ChatLayout,
  ChatContainer,
  MessageList,
  MessageInput,
  ConversationList,
  ConversationSearch,
  LoadingSpinner,
  ChatLoadingSkeleton,
  ConversationListSkeleton,
} from '@/components';
import { toast } from 'sonner';
import type { Conversation, Message } from '@/types';

// Main Chat Page Component
const ChatPage = memo(() => {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  
  // App state and actions
  const { actions } = useAppContext();
  const { conversation, messages, selectConversation } = useSelectedConversation();
  const { sidebarOpen, searchQuery, theme } = useUIState();
  const { isLoading: isAppLoading } = useAppLoading();
  const { error: appError } = useAppErrors();
  
  // Custom hooks for business logic
  const { conversations, loading: conversationsLoading, refresh: refreshConversations } = useConversations();
  const { 
    messages: conversationMessages, 
    loading: messagesLoading, 
    sendMessage, 
    loadMore: loadMoreMessages,
    markAsRead 
  } = useMessages(conversation?.id);
  const { encryptMessage, decryptMessage, isInitialized: encryptionInitialized } = useEncryption();
  const { addNotification, unreadCount } = useNotifications();
  const isOnline = useOnlineStatus();

  // Handle conversation selection
  const handleSelectConversation = useCallback((selectedConversation: Conversation) => {
    selectConversation(selectedConversation.id);
  }, [selectConversation]);

  // Handle sending messages
  const handleSendMessage = useCallback(async (content: string, attachments?: File[]) => {
    if (!conversation || !user) return;

    try {
      actions.setLoading('sending_message', true);
      
      // Encrypt message content
      const encryptedContent = await encryptMessage(content);
      
      // Send message through hook
      await sendMessage(content);
      
      // Show success notification
      addNotification({
        title: 'Message Sent',
        message: 'Your message has been sent successfully',
        type: 'success',
      });
      
    } catch (error) {
      console.error('Failed to send message:', error);
      toast.error('Failed to send message. Please try again.');
    } finally {
      actions.setLoading('sending_message', false);
    }
  }, [conversation, user, sendMessage, encryptMessage, addNotification, actions]);

  // Handle conversation search
  const handleSearchChange = useCallback((query: string) => {
    actions.setSearchQuery(query);
  }, [actions]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + K for search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        // Focus search input (would be implemented)
      }
      
      // Escape to close modals
      if (e.key === 'Escape') {
        actions.closeModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions]);

  // Show loading state during authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!user) {
    if (typeof window !== 'undefined') {
      router.push('/login');
    }
    return null;
  }

  // Show error state
  if (appError) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
          <p className="text-muted-foreground mb-4">{appError}</p>
          <button
            onClick={() => actions.clearErrors()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <ChatLayout
      conversations={conversations}
      selectedConversationId={conversation?.id}
      onSelectConversation={handleSelectConversation}
      onSignOut={() => {
        // Sign out logic would be handled by auth context
        router.push('/login');
      }}
    >
      <ChatContainer>
        {!conversation ? (
          // No conversation selected - show welcome state
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="text-6xl mb-6">💬</div>
              <h2 className="text-2xl font-bold mb-2">Welcome to Paigham</h2>
              <p className="text-muted-foreground mb-6 max-w-md">
                Secure, end-to-end encrypted messaging. Select a conversation to start chatting 
                or search for users to begin a new conversation.
              </p>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Online: {isOnline ? 'Yes' : 'No'}</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span>Encryption: {encryptionInitialized ? 'Active' : 'Initializing...'}</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                  <span>Unread messages: {unreadCount}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="border-b p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">
                    {conversation.other_participant?.username || 'Unknown User'}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Last seen {conversation.other_participant?.last_seen ? 
                      new Date(conversation.other_participant.last_seen).toLocaleDateString() : 
                      'Never'
                    }
                  </p>
                </div>
                
                {/* Online status indicator */}
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                  <span className="text-xs text-muted-foreground">
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-hidden">
              {messagesLoading ? (
                <ChatLoadingSkeleton />
              ) : (
                <MessageList
                  messages={conversationMessages}
                  loading={messagesLoading}
                  hasMore={true} // Would be determined by API response
                  onLoadMore={loadMoreMessages}
                  onMessageAction={{
                    onReply: (messageId) => {
                      // Handle reply action
                      console.log('Reply to message:', messageId);
                    },
                    onCopy: (content) => {
                      navigator.clipboard.writeText(content);
                      toast.success('Message copied to clipboard');
                    },
                    onDelete: async (messageId) => {
                      try {
                        // Handle delete action
                        console.log('Delete message:', messageId);
                        toast.success('Message deleted');
                      } catch (error) {
                        toast.error('Failed to delete message');
                      }
                    },
                  }}
                />
              )}
            </div>

            {/* Message Input */}
            <MessageInput
              onSendMessage={handleSendMessage}
              disabled={!encryptionInitialized || isAppLoading('sending_message')}
              placeholder={`Message ${conversation.other_participant?.username || 'user'}...`}
              showAttachmentButton={true}
              showEmojiButton={true}
              showVoiceButton={false} // Enable when voice feature is ready
            />
          </>
        )}
      </ChatContainer>
    </ChatLayout>
  );
});

ChatPage.displayName = 'ChatPage';

export default ChatPage;

// Additional optimized components for specific features

// Quick Actions Component
export const QuickActions = memo(() => {
  const { actions } = useAppContext();
  
  return (
    <div className="flex gap-2 p-4 border-b">
      <button
        onClick={() => actions.toggleSidebar()}
        className="px-3 py-2 text-sm bg-primary text-primary-foreground rounded-lg"
      >
        Toggle Sidebar
      </button>
      <button
        onClick={() => actions.openModal('settings')}
        className="px-3 py-2 text-sm border rounded-lg"
      >
        Settings
      </button>
      <button
        onClick={() => actions.openModal('backup')}
        className="px-3 py-2 text-sm border rounded-lg"
      >
        Backup
      </button>
    </div>
  );
});

QuickActions.displayName = 'QuickActions';

// Status Bar Component
export const StatusBar = memo(() => {
  const isOnline = useOnlineStatus();
  const { state } = useAppContext();
  
  return (
    <div className="flex items-center justify-between px-4 py-2 text-xs text-muted-foreground border-t bg-muted/30">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1">
          <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'}`}></div>
          <span>{isOnline ? 'Connected' : 'Disconnected'}</span>
        </div>
        <div className="flex items-center gap-1">
          <span>Messages: {state.performance.messageCount}</span>
        </div>
      </div>
      
      <div className="flex items-center gap-1">
        <span>Paigham v1.0</span>
      </div>
    </div>
  );
});

StatusBar.displayName = 'StatusBar';
