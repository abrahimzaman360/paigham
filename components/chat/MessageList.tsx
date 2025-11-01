'use client';

import React, { memo, useEffect, useRef } from 'react';
import { cn } from '@/utils';
import type { Message } from '@/types';
import { MessageBubble } from './MessageBubble';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ScrollArea } from '@/components/ui/scroll-area';

interface MessageListProps {
  messages: Message[];
  loading?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onMessageAction?: {
    onReply?: (messageId: string) => void;
    onEdit?: (messageId: string) => void;
    onDelete?: (messageId: string) => void;
    onCopy?: (content: string) => void;
    onShare?: (messageId: string) => void;
    onReaction?: (messageId: string, reaction: string) => void;
  };
  className?: string;
}

export const MessageList = memo<MessageListProps>(({
  messages,
  loading = false,
  hasMore = false,
  onLoadMore,
  onMessageAction,
  className,
}) => {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isLoadingMore = useRef(false);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0 && containerRef.current) {
      const container = containerRef.current;
      const isNearBottom = 
        container.scrollHeight - container.scrollTop - container.clientHeight < 200;

      if (isNearBottom || messages.length <= 10) {
        container.scrollTop = container.scrollHeight;
      }
    }
  }, [messages]);

  // Handle scroll for loading more messages
  const handleScroll = () => {
    if (!hasMore || loading || isLoadingMore.current) return;

    const container = containerRef.current;
    if (!container) return;

    const { scrollTop } = container;
    if (scrollTop < 100 && onLoadMore) {
      isLoadingMore.current = true;
      onLoadMore();
      
      // Reset loading flag after a delay
      setTimeout(() => {
        isLoadingMore.current = false;
      }, 1000);
    }
  };

  // Group messages by date
  const groupMessagesByDate = (messages: Message[]) => {
    const groups: { date: string; messages: Message[] }[] = [];
    let currentGroup: { date: string; messages: Message[] } | null = null;

    messages.forEach(message => {
      const messageDate = new Date(message.sent_at).toDateString();
      
      if (!currentGroup || currentGroup.date !== messageDate) {
        if (currentGroup) {
          groups.push(currentGroup);
        }
        currentGroup = {
          date: messageDate,
          messages: [message],
        };
      } else {
        currentGroup.messages.push(message);
      }
    });

    if (currentGroup) {
      groups.push(currentGroup);
    }

    return groups;
  };

  const messageGroups = groupMessagesByDate(messages);

  if (messages.length === 0 && !loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <div className="text-4xl mb-4">💬</div>
          <p className="text-lg font-medium">No messages yet</p>
          <p className="text-sm">Start a conversation to see messages here</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn('flex-1 overflow-y-auto p-4 space-y-4', className)}
      onScroll={handleScroll}
    >
      {/* Loading indicator for more messages */}
      {hasMore && (
        <div className="flex justify-center">
          <button
            onClick={onLoadMore}
            disabled={loading}
            className="text-muted-foreground hover:text-foreground text-sm px-4 py-2 rounded-lg hover:bg-muted transition-colors"
          >
            {loading ? (
              <LoadingSpinner size="sm" />
            ) : (
              'Load older messages'
            )}
          </button>
        </div>
      )}

      {/* Message groups */}
      {messageGroups.map((group, groupIndex) => (
        <div key={group.date} className="space-y-3">
          {/* Date separator */}
          <div className="flex items-center justify-center">
            <div className="bg-muted text-muted-foreground text-xs px-3 py-1 rounded-full">
              {new Date(group.date).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </div>
          </div>

          {/* Messages in this group */}
          <div className="space-y-1">
            {group.messages.map((message) => {
              const isOwn = onMessageAction?.onEdit ? true : false; // This will be determined by actual user context
              
              return (
                <MessageBubble
                  key={message.id}
                  message={message}
                  isOwn={isOwn}
                  onReply={onMessageAction?.onReply}
                  onEdit={onMessageAction?.onEdit}
                  onDelete={onMessageAction?.onDelete}
                  onCopy={onMessageAction?.onCopy}
                  onShare={onMessageAction?.onShare}
                  onReaction={onMessageAction?.onReaction}
                />
              );
            })}
          </div>
        </div>
      ))}

      {/* Loading indicator for new messages */}
      {loading && messages.length > 0 && (
        <div className="flex justify-center py-2">
          <LoadingSpinner size="sm" />
        </div>
      )}
    </div>
  );
});

MessageList.displayName = 'MessageList';
