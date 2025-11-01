import React, { memo } from 'react';
import { cn } from '@/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  color?: 'primary' | 'secondary' | 'white';
}

export const LoadingSpinner = memo<LoadingSpinnerProps>(({
  size = 'md',
  className,
  color = 'primary',
}) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
  };

  const colorClasses = {
    primary: 'border-primary',
    secondary: 'border-muted-foreground',
    white: 'border-white',
  };

  return (
    <div
      className={cn(
        'animate-spin rounded-full border-2 border-t-transparent',
        sizeClasses[size],
        colorClasses[color],
        className
      )}
      role="status"
      aria-label="Loading"
    >
      <span className="sr-only">Loading...</span>
    </div>
  );
});

LoadingSpinner.displayName = 'LoadingSpinner';

// Loading skeleton component
interface LoadingSkeletonProps {
  className?: string;
  lines?: number;
  height?: string;
  rounded?: boolean;
}

export const LoadingSkeleton = memo<LoadingSkeletonProps>(({
  className,
  lines = 1,
  height = 'h-4',
  rounded = true,
}) => {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={cn(
            'animate-pulse bg-muted',
            height,
            rounded && 'rounded',
            i === lines - 1 && lines > 1 && 'w-3/4' // Last line shorter
          )}
        />
      ))}
    </div>
  );
});

LoadingSkeleton.displayName = 'LoadingSkeleton';

// Chat-specific loading skeletons
export const ChatLoadingSkeleton = memo(() => {
  return (
    <div className="flex-1 p-4 space-y-4">
      {/* Date separator skeleton */}
      <div className="flex justify-center">
        <div className="bg-muted text-muted-foreground text-xs px-3 py-1 rounded-full">
          <LoadingSkeleton width="120px" height="20px" />
        </div>
      </div>

      {/* Message bubbles skeleton */}
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex gap-3">
          <LoadingSkeleton width="32px" height="32px" rounded />
          <div className="flex-1 space-y-2">
            <LoadingSkeleton width="100px" height="16px" />
            <div className="flex gap-3">
              <LoadingSkeleton
                width={`${60 + Math.random() * 30}%`}
                height="24px"
                rounded
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
});

ChatLoadingSkeleton.displayName = 'ChatLoadingSkeleton';

export const ConversationListSkeleton = memo(() => {
  return (
    <div className="space-y-3">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-3">
          <LoadingSkeleton width="48px" height="48px" rounded />
          <div className="flex-1 space-y-2">
            <LoadingSkeleton width="60%" height="16px" />
            <LoadingSkeleton width="80%" height="14px" />
          </div>
          <LoadingSkeleton width="40px" height="12px" />
        </div>
      ))}
    </div>
  );
});

ConversationListSkeleton.displayName = 'ConversationListSkeleton';
