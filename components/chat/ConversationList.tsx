import React, { memo } from 'react';
import { useAuth } from '@/contexts';
import { formatDateForDisplay, generateInitials } from '@/utils';
import { cn } from '@/utils';
import type { Conversation } from '@/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  MoreVertical,
  Pin,
  Archive,
  Trash2,
  Search,
  Users,
  Lock,
  Circle,
} from 'lucide-react';

interface ConversationItemProps {
  conversation: Conversation;
  isSelected?: boolean;
  onSelect?: (conversation: Conversation) => void;
  onPin?: (conversationId: string) => void;
  onArchive?: (conversationId: string) => void;
  onDelete?: (conversationId: string) => void;
  className?: string;
}

export const ConversationItem = memo<ConversationItemProps>(({
  conversation,
  isSelected = false,
  onSelect,
  onPin,
  onArchive,
  onDelete,
  className,
}) => {
  const { user } = useAuth();
  
  const otherParticipant = conversation.other_participant;
  const lastMessage = conversation.last_message;
  const unreadCount = conversation.unread_count || 0;
  const isPinned = conversation.is_pinned;
  const isArchived = conversation.is_archived;

  const handleClick = () => {
    if (onSelect) {
      onSelect(conversation);
    }
  };

  const handleAction = (action: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    action();
  };

  // Don't render archived conversations unless explicitly requested
  if (isArchived) return null;

  return (
    <div
      className={cn(
        'flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50 transition-colors group',
        'border-b border-border/50 last:border-b-0',
        isSelected && 'bg-muted',
        className
      )}
      onClick={handleClick}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        <Avatar className="w-12 h-12">
          <AvatarImage src={otherParticipant?.avatar_url} />
          <AvatarFallback className="bg-primary/10">
            {otherParticipant?.username 
              ? generateInitials(otherParticipant.username)
              : 'U'
            }
          </AvatarFallback>
        </Avatar>
        
        {/* Online status indicator */}
        <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-background rounded-full">
          {/* You could add logic here to show actual online status */}
        </div>
      </div>

      {/* Conversation info */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Participant name */}
            <h3 className="font-medium text-sm truncate">
              {otherParticipant?.username || 'Unknown User'}
            </h3>
            
            {/* Verification badge (for future use) */}
            {otherParticipant?.id && (
              <Lock className="w-3 h-3 text-muted-foreground flex-shrink-0" />
            )}
            
            {/* Pin indicator */}
            {isPinned && (
              <Pin className="w-3 h-3 text-primary flex-shrink-0" />
            )}
          </div>
          
          {/* Timestamp */}
          {lastMessage?.sent_at && (
            <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
              {formatDateForDisplay(lastMessage.sent_at)}
            </span>
          )}
        </div>

        {/* Last message */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Message type indicator */}
            {lastMessage?.message_type === 'image' && (
              <span className="text-xs">📷</span>
            )}
            {lastMessage?.message_type === 'file' && (
              <span className="text-xs">📎</span>
            )}
            {lastMessage?.message_type === 'system' && (
              <span className="text-xs text-muted-foreground italic">System message</span>
            )}
            
            {/* Message content */}
            <p className="text-sm text-muted-foreground truncate flex-1">
              {lastMessage?.content || 'No messages yet'}
            </p>
            
            {/* Message status (for own messages) */}
            {lastMessage && lastMessage.sender_id === user?.id && (
              <div className="text-xs text-muted-foreground flex-shrink-0">
                {lastMessage.read_at ? '✓✓' : lastMessage.sent_at ? '✓' : '⏳'}
              </div>
            )}
          </div>
          
          {/* Unread count badge */}
          {unreadCount > 0 && (
            <Badge 
              variant="default" 
              className="bg-primary text-primary-foreground text-xs min-w-[20px] h-5 flex items-center justify-center flex-shrink-0 ml-2"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </div>
      </div>

      {/* Action menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="w-8 h-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={handleAction(() => {})}
          >
            <MoreVertical className="w-3 h-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!isPinned && onPin && (
            <DropdownMenuItem onClick={handleAction(() => onPin(conversation.id))}>
              <Pin className="w-4 h-4 mr-2" />
              Pin conversation
            </DropdownMenuItem>
          )}
          {onArchive && (
            <DropdownMenuItem onClick={handleAction(() => onArchive(conversation.id))}>
              <Archive className="w-4 h-4 mr-2" />
              Archive
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          {onDelete && (
            <DropdownMenuItem 
              onClick={handleAction(() => onDelete(conversation.id))}
              className="text-destructive"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
});

ConversationItem.displayName = 'ConversationItem';

// Conversation list component
interface ConversationListProps {
  conversations: Conversation[];
  selectedConversationId?: string;
  onSelectConversation?: (conversation: Conversation) => void;
  onPinConversation?: (conversationId: string) => void;
  onArchiveConversation?: (conversationId: string) => void;
  onDeleteConversation?: (conversationId: string) => void;
  loading?: boolean;
  className?: string;
}

export const ConversationList = memo<ConversationListProps>(({
  conversations,
  selectedConversationId,
  onSelectConversation,
  onPinConversation,
  onArchiveConversation,
  onDeleteConversation,
  loading = false,
  className,
}) => {
  if (loading) {
    return (
      <div className={cn('flex-1 overflow-y-auto', className)}>
        {/* Loading skeleton */}
        <div className="p-4 space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-12 h-12 bg-muted rounded-full animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-muted rounded animate-pulse" />
                <div className="h-3 bg-muted rounded animate-pulse w-3/4" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className={cn('flex-1 flex items-center justify-center', className)}>
        <div className="text-center">
          <div className="text-4xl mb-4">💬</div>
          <h3 className="text-lg font-medium mb-2">No conversations</h3>
          <p className="text-sm text-muted-foreground">
            Start a new conversation to see it here
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex-1 overflow-y-auto', className)}>
      {conversations.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          isSelected={selectedConversationId === conversation.id}
          onSelect={onSelectConversation}
          onPin={onPinConversation}
          onArchive={onArchiveConversation}
          onDelete={onDeleteConversation}
        />
      ))}
    </div>
  );
});

ConversationList.displayName = 'ConversationList';

// Search bar for conversations
interface ConversationSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const ConversationSearch = memo<ConversationSearchProps>(({
  value,
  onChange,
  placeholder = "Search conversations...",
  className,
}) => {
  return (
    <div className={cn('p-4 border-b', className)}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-10 pr-4 py-2 bg-muted rounded-lg border-0 focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>
    </div>
  );
});

ConversationSearch.displayName = 'ConversationSearch';
