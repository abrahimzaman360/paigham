'use client';

import React, { memo, useState, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts';
import { cn } from '@/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Send,
  Paperclip,
  Smile,
  ArrowUp,
  Mic,
  Image,
  File,
  X,
} from 'lucide-react';
import { AttachmentUpload } from './MessageAttachments';
import { ReactionPicker } from './MessageReactions';
import { MESSAGE_CONFIG } from '@/constants';

interface MessageInputProps {
  onSendMessage?: (content: string, attachments?: File[]) => void;
  onTyping?: (isTyping: boolean) => void;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  maxLength?: number;
  showAttachmentButton?: boolean;
  showEmojiButton?: boolean;
  showVoiceButton?: boolean;
  className?: string;
}

export const MessageInput = memo<MessageInputProps>(({
  onSendMessage,
  onTyping,
  placeholder = "Type a message...",
  disabled = false,
  autoFocus = false,
  maxLength = MESSAGE_CONFIG.MAX_CONTENT_LENGTH,
  showAttachmentButton = true,
  showEmojiButton = true,
  showVoiceButton = false,
  className,
}) => {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showAttachmentUpload, setShowAttachmentUpload] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  // Handle message input change
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setMessage(value);

    // Handle typing indicator
    if (onTyping && value.trim()) {
      setIsTyping(true);
      
      // Clear existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      // Set new timeout to stop typing indicator
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
        onTyping(false);
      }, 1000);
      
      onTyping(true);
    } else if (onTyping) {
      setIsTyping(false);
      onTyping(false);
    }
  }, [onTyping]);

  // Handle send message
  const handleSendMessage = useCallback(() => {
    if (!message.trim() && attachments.length === 0) return;
    
    onSendMessage?.(message, attachments);
    
    // Reset form
    setMessage('');
    setAttachments([]);
    setIsTyping(false);
    
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
    
    if (onTyping) {
      onTyping(false);
    }
  }, [message, attachments, onSendMessage, onTyping]);

  // Handle keyboard events
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [handleSendMessage]);

  // Auto-resize textarea
  const handleTextareaResize = useCallback(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 120)}px`;
    }
  }, []);

  // Handle file attachment
  const handleFilesSelected = useCallback((files: File[]) => {
    setAttachments(prev => [...prev, ...files]);
    setShowAttachmentUpload(false);
  }, []);

  // Remove attachment
  const removeAttachment = useCallback((index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  }, []);

  // Handle emoji selection
  const handleEmojiSelect = useCallback((emoji: string) => {
    setMessage(prev => prev + emoji);
    setShowEmojiPicker(false);
    
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Handle voice recording
  const handleVoiceRecord = useCallback(() => {
    if (!showVoiceButton) return;
    
    if (isRecording) {
      // Stop recording
      setIsRecording(false);
      // Handle voice message sending
    } else {
      // Start recording
      setIsRecording(true);
      // Implement voice recording logic
    }
  }, [isRecording, showVoiceButton]);

  if (!user) return null;

  return (
    <div className={cn('border-t bg-background p-4', className)}>
      {/* Attachment Preview */}
      {attachments.length > 0 && (
        <div className="mb-3 space-y-2">
          {attachments.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-2 p-2 bg-muted rounded-lg"
            >
              <div className="flex-1 text-sm">
                <div className="font-medium truncate">{file.name}</div>
                <div className="text-muted-foreground text-xs">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="w-6 h-6 p-0"
                onClick={() => removeAttachment(index)}
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Attachment Upload */}
      {showAttachmentUpload && (
        <div className="mb-3">
          <AttachmentUpload
            onFilesSelected={handleFilesSelected}
            maxFiles={MESSAGE_CONFIG.MAX_ATTACHMENTS - attachments.length}
            maxFileSize={MESSAGE_CONFIG.MAX_FILE_SIZE}
          />
        </div>
      )}

      {/* Input Area */}
      <div className="flex items-end gap-2">
        {/* Attachment Button */}
        {showAttachmentButton && (
          <Button
            variant="ghost"
            size="sm"
            className="w-10 h-10 p-0 flex-shrink-0"
            onClick={() => setShowAttachmentUpload(!showAttachmentUpload)}
            disabled={disabled || attachments.length >= MESSAGE_CONFIG.MAX_ATTACHMENTS}
          >
            <Paperclip className="w-4 h-4" />
          </Button>
        )}

        {/* Voice Recording Button */}
        {showVoiceButton && (
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'w-10 h-10 p-0 flex-shrink-0',
              isRecording && 'bg-destructive text-destructive-foreground'
            )}
            onClick={handleVoiceRecord}
            disabled={disabled}
          >
            <Mic className="w-4 h-4" />
          </Button>
        )}

        {/* Text Input */}
        <div className="flex-1 relative">
          <Textarea
            ref={inputRef}
            value={message}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onInput={handleTextareaResize}
            placeholder={placeholder}
            disabled={disabled}
            autoFocus={autoFocus}
            maxLength={maxLength}
            className={cn(
              'min-h-[40px] max-h-[120px] resize-none pr-10',
              'border-0 focus-visible:ring-0 focus-visible:ring-offset-0'
            )}
            style={{ scrollbarWidth: 'none' }}
          />

          {/* Emoji Picker */}
          {showEmojiPicker && (
            <div className="absolute bottom-full left-0 mb-2 z-50">
              <ReactionPicker onReactionSelect={handleEmojiSelect} />
            </div>
          )}

          {/* Emoji Button */}
          {showEmojiButton && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-2 bottom-2 w-6 h-6 p-0"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            >
              <Smile className="w-3 h-3" />
            </Button>
          )}
        </div>

        {/* Send/Record Button */}
        <Button
          onClick={isRecording ? handleVoiceRecord : handleSendMessage}
          disabled={disabled || (!message.trim() && attachments.length === 0)}
          className="w-10 h-10 p-0 flex-shrink-0"
        >
          {isRecording ? (
            <div className="w-2 h-2 bg-destructive rounded-full animate-pulse" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </Button>
      </div>

      {/* Character Counter */}
      {message.length > maxLength * 0.9 && (
        <div className="text-xs text-muted-foreground text-right mt-1">
          {message.length}/{maxLength}
        </div>
      )}

      {/* Typing Indicator */}
      {isTyping && (
        <div className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
          <div className="flex space-x-1">
            <div className="w-1 h-1 bg-muted-foreground rounded-full animate-bounce" />
            <div className="w-1 h-1 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
            <div className="w-1 h-1 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
          </div>
          Typing...
        </div>
      )}
    </div>
  );
});

MessageInput.displayName = 'MessageInput';

// Quick actions toolbar for message input
interface MessageInputActionsProps {
  onUploadImage?: () => void;
  onUploadFile?: () => void;
  onStartVoice?: () => void;
  className?: string;
}

export const MessageInputActions = memo<MessageInputActionsProps>(({
  onUploadImage,
  onUploadFile,
  onStartVoice,
  className,
}) => {
  return (
    <div className={cn('flex items-center gap-1', className)}>
      {onUploadImage && (
        <Button
          variant="ghost"
          size="sm"
          className="w-8 h-8 p-0"
          onClick={onUploadImage}
        >
          <Image className="w-3 h-3" />
        </Button>
      )}
      {onUploadFile && (
        <Button
          variant="ghost"
          size="sm"
          className="w-8 h-8 p-0"
          onClick={onUploadFile}
        >
          <File className="w-3 h-3" />
        </Button>
      )}
      {onStartVoice && (
        <Button
          variant="ghost"
          size="sm"
          className="w-8 h-8 p-0"
          onClick={onStartVoice}
        >
          <Mic className="w-3 h-3" />
        </Button>
      )}
    </div>
  );
});

MessageInputActions.displayName = 'MessageInputActions';
