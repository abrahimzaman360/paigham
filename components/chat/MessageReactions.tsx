import React, { memo } from 'react';
import { cn } from '@/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { MessageReaction } from '@/types';

interface MessageReactionsProps {
  reactions: MessageReaction[];
  onReaction?: (reaction: string) => void;
  className?: string;
}

// Common reaction emojis
const REACTION_EMOJIS: Record<string, string> = {
  like: '👍',
  love: '❤️',
  laugh: '😄',
  wow: '😮',
  sad: '😢',
  angry: '😡',
  thumbsup: '👍',
  thumbsdown: '👎',
  heart: '❤️',
  fire: '🔥',
  party: '🎉',
};

export const MessageReactions = memo<MessageReactionsProps>(({
  reactions,
  onReaction,
  className,
}) => {
  // Group reactions by type
  const groupedReactions = reactions.reduce((acc, reaction) => {
    if (!acc[reaction.reaction_type]) {
      acc[reaction.reaction_type] = [];
    }
    acc[reaction.reaction_type].push(reaction);
    return acc;
  }, {} as Record<string, MessageReaction[]>);

  const reactionTypes = Object.keys(groupedReactions);

  if (reactionTypes.length === 0) {
    return null;
  }

  return (
    <div className={cn('flex flex-wrap gap-1 mt-2', className)}>
      {reactionTypes.map((type) => {
        const reactionsForType = groupedReactions[type];
        const emoji = REACTION_EMOJIS[type.toLowerCase()] || type;
        const userIds = reactionsForType.map(r => r.user_id);
        
        // Get unique users (for display purposes)
        const uniqueUsers = [...new Set(userIds)];
        const displayCount = uniqueUsers.length;
        const actualCount = reactionsForType.length;

        return (
          <TooltipProvider key={type}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="secondary"
                  size="sm"
                  className={cn(
                    'h-6 px-2 text-xs rounded-full hover:scale-105 transition-transform',
                    'bg-background/80 backdrop-blur-sm border border-border/50'
                  )}
                  onClick={() => onReaction?.(type)}
                >
                  <span className="mr-1">{emoji}</span>
                  {displayCount > 1 && (
                    <span className="text-xs">{displayCount}</span>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <div className="text-sm">
                  <div className="font-medium">
                    {displayCount === 1 ? '1 person' : `${displayCount} people`} reacted
                  </div>
                  <div className="text-muted-foreground mt-1">
                    {reactionsForType
                      .slice(0, 3)
                      .map(r => r.user_id.slice(0, 8))
                      .join(', ')}
                    {uniqueUsers.length > 3 && ` and ${uniqueUsers.length - 3} others`}
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      })}
    </div>
  );
});

MessageReactions.displayName = 'MessageReactions';

// Quick reaction picker component
interface ReactionPickerProps {
  onReactionSelect?: (reaction: string) => void;
  className?: string;
}

export const ReactionPicker = memo<ReactionPickerProps>(({
  onReactionSelect,
  className,
}) => {
  const quickReactions = ['like', 'love', 'laugh', 'wow', 'sad', 'angry'];

  return (
    <div
      className={cn(
        'flex items-center gap-1 p-2 bg-background/95 backdrop-blur-sm border rounded-lg shadow-lg',
        className
      )}
    >
      {quickReactions.map((reaction) => (
        <Button
          key={reaction}
          variant="ghost"
          size="sm"
          className="w-8 h-8 p-0 hover:scale-110 transition-transform"
          onClick={() => onReactionSelect?.(reaction)}
        >
          <span className="text-lg">
            {REACTION_EMOJIS[reaction]}
          </span>
        </Button>
      ))}
    </div>
  );
});

ReactionPicker.displayName = 'ReactionPicker';
