'use client';

import React, { memo, useState } from 'react';
import { cn, formatFileSize, isImageFile } from '@/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Download,
  File,
  Image,
  FileText,
  ExternalLink,
} from 'lucide-react';
import type { MessageAttachment } from '@/types';

interface MessageAttachmentsProps {
  attachments: MessageAttachment[];
  className?: string;
}

export const MessageAttachments = memo<MessageAttachmentsProps>(({
  attachments,
  className,
}) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const renderAttachmentIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) {
      return <Image className="w-5 h-5 text-blue-500" />;
    }
    if (fileType === 'application/pdf') {
      return <FileText className="w-5 h-5 text-red-500" />;
    }
    return <File className="w-5 h-5 text-gray-500" />;
  };

  const handleDownload = (attachment: MessageAttachment) => {
    // Create a temporary link to trigger download
    const link = document.createElement('a');
    link.href = attachment.file_url;
    link.download = attachment.file_name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImagePreview = (attachment: MessageAttachment) => {
    if (isImageFile(attachment.file_name)) {
      setPreviewImage(attachment.file_url);
    }
  };

  if (attachments.length === 0) {
    return null;
  }

  return (
    <>
      <div className={cn('space-y-2', className)}>
        {attachments.map((attachment) => (
          <Card
            key={attachment.id}
            className={cn(
              'p-3 cursor-pointer hover:bg-muted/50 transition-colors',
              'border border-border/50 bg-background/80 backdrop-blur-sm'
            )}
            onClick={() => handleImagePreview(attachment)}
          >
            <div className="flex items-center gap-3">
              {/* File icon */}
              <div className="flex-shrink-0">
                {isImageFile(attachment.file_name) ? (
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-muted">
                    <img
                      src={attachment.file_url}
                      alt={attachment.file_name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        // Fallback to icon if image fails to load
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                        target.nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                    <div className="hidden w-full h-full flex items-center justify-center">
                      <Image className="w-6 h-6 text-muted-foreground" />
                    </div>
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                    {renderAttachmentIcon(attachment.file_type)}
                  </div>
                )}
              </div>

              {/* File info */}
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">
                  {attachment.file_name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {formatFileSize(attachment.file_size)}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1">
                {isImageFile(attachment.file_name) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-8 h-8 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleImagePreview(attachment);
                    }}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-8 h-8 p-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownload(attachment);
                  }}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Image Preview Modal */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle>Image Preview</DialogTitle>
          </DialogHeader>
          <div className="p-6 pt-0">
            {previewImage && (
              <img
                src={previewImage}
                alt="Preview"
                className="w-full h-auto max-h-[70vh] object-contain rounded-lg"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
});

MessageAttachments.displayName = 'MessageAttachments';

// Attachment Upload Component
interface AttachmentUploadProps {
  onFilesSelected?: (files: File[]) => void;
  maxFiles?: number;
  maxFileSize?: number;
  acceptedTypes?: string[];
  className?: string;
}

export const AttachmentUpload = memo<AttachmentUploadProps>(({
  onFilesSelected,
  maxFiles = 5,
  maxFileSize = 10 * 1024 * 1024, // 10MB
  acceptedTypes = [],
  className,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});

  const handleFileSelect = (files: FileList | null) => {
    if (!files || !onFilesSelected) return;

    const validFiles = Array.from(files).filter((file) => {
      if (file.size > maxFileSize) {
        console.warn(`File ${file.name} is too large`);
        return false;
      }
      if (acceptedTypes.length > 0 && !acceptedTypes.includes(file.type)) {
        console.warn(`File type ${file.type} is not accepted`);
        return false;
      }
      return true;
    });

    if (validFiles.length > 0) {
      onFilesSelected(validFiles);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  return (
    <div
      className={cn(
        'border-2 border-dashed rounded-lg p-4 text-center transition-colors',
        isDragOver
          ? 'border-primary bg-primary/5'
          : 'border-border hover:border-border/80',
        className
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="space-y-2">
        <div className="text-sm text-muted-foreground">
          Drop files here or click to upload
        </div>
        <div className="text-xs text-muted-foreground">
          Max {maxFiles} files, {formatFileSize(maxFileSize)} each
        </div>
      </div>
      <input
        type="file"
        multiple
        accept={acceptedTypes.join(',')}
        onChange={(e) => handleFileSelect(e.target.files)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
    </div>
  );
});

AttachmentUpload.displayName = 'AttachmentUpload';
