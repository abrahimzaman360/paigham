import React, { memo } from 'react';
import { formatDateForDisplay } from '@/utils';
import { cn } from '@/utils';
import type { Message } from '@/types';
import { MessageReactions } from './MessageReactions';
import { MessageAttachments } from './MessageAttachments';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  MoreHorizontal,
  Copy,
  Reply,
  Share,
  Trash2,
  Edit,
} from 'lucide-react';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  onReply?: (messageId: string) => void;
  onEdit?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
  onCopy?: (content: string) => void;
  onShare?: (messageId: string) => void;
  onReaction?: (messageId: string, reaction: string) => void;
  showTimestamp?: boolean;
  className?: string;
}

export const MessageBubble = memo<MessageBubbleProps>(({
  message,
  isOwn,
  onReply,
  onEdit,
  onDelete,
  onCopy,
  onShare,
  onReaction,
  showTimestamp = true,
  className,
}) => {
  const handleAction = (action: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    action();
  };

  const handleReaction = (reaction: string) => () => {
    if (onReaction) {
      onReaction(message.id, reaction);
    }
  };

  const renderContent = () => {
    if (message.is_deleted) {
      return (
        <div className="text-muted-foreground text-sm italic">
          This message has been deleted
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <div className="whitespace-pre-wrap break-words">
          {message.content}
        </div>
        
        {message.attachments && message.attachments.length > 0 && (
          <MessageAttachments attachments={message.attachments} />
        )}
      </div>
    );
  };

  return (
    <div
      className={cn(
        'flex gap-3 group hover:bg-muted/50 p-2 rounded-lg transition-colors',
        isOwn ? 'flex-row-reverse' : 'flex-row',
        className
      )}
    >
      {/* Avatar */}
      {!isOwn && (
        <Avatar className="w-8 h-8 flex-shrink-0">
          <AvatarFallback className="text-xs bg-primary/10">
            {message.sender_id.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      )}

      {/* Message content */}
      <div
        className={cn(
          'flex-1 min-w-0',
          isOwn ? 'flex flex-col items-end' : 'flex flex-col items-start'
        )}
      >
        {/* Sender name and timestamp */}
        <div
          className={cn(
            'flex items-center gap-2 text-xs text-muted-foreground mb-1',
            isOwn ? 'flex-row-reverse' : 'flex-row'
          )}
        >
          {showTimestamp && (
            <time dateTime={message.sent_at}>
              {formatDateForDisplay(message.sent_at)}
            </time>
          )}
          {message.is_edited && <span>(edited)</span>}
        </div>

        {/* Message bubble */}
        <div
          className={cn(
            'max-w-[70%] rounded-2xl px-4 py-2 relative',
            isOwn
              ? 'bg-primary text-primary-foreground ml-auto'
              : 'bg-muted',
            'shadow-sm'
          )}
        >
          {/* Reply indicator */}
          {message.reply_to_id && (
            <div className="text-xs text-muted-foreground mb-1 pb-1 border-l-2 border-primary/20 pl-2">
              Replying to a message
            </div>
          )}

          {/* Message content */}
          <div className="relative">
            {renderContent()}
          </div>

          {/* Action menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  'absolute -top-1 -right-1 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity',
                  isOwn ? 'left-0 right-auto -translate-x-full' : 'right-0'
                )}
              >
                <MoreHorizontal className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align={isOwn ? 'end' : 'start'}>
              <DropdownMenuItem onClick={handleAction(() => onCopy?.(message.content))}>
                <Copy className="w-4 h-4 mr-2" />
                Copy
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleAction(() => onReply?.(message.id))}>
                <Reply className="w-4 h-4 mr-2" />
                Reply
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleAction(() => onShare?.(message.id))}>
                <Share className="w-4 h-4 mr-2" />
                Share
              </DropdownMenuItem>
              {isOwn && (
                <>
                  <DropdownMenuItem onClick={handleAction(() => onEdit?.(message.id))}>
                    <Edit className="w-4 h-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleAction(() => onDelete?.(message.id))}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Message reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <MessageReactions
            reactions={message.reactions}
            onReaction={handleReaction}
          />
        )}

        {/* Status indicators */}
        {isOwn && (
          <div className="text-xs text-muted-foreground mt-1">
            {message.delivered_at ? '✓✓' : message.sent_at ? '✓' : '⏳'}
          </div>
        )}
      </div>
    </div>
  );
});

MessageBubble.displayName = 'MessageBubble';
