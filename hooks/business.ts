'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { EncryptionService } from '@/lib/encryption';
import { useAuth } from '@/contexts';
import { STORAGE_KEYS, ENCRYPTION_CONFIG } from '@/constants';

// Hook for encryption operations
export function useEncryption() {
  const { user } = useAuth();
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Initialize encryption for user
  const initializeEncryption = useCallback(async () => {
    if (!user) return false;

    try {
      setIsLoading(true);
      setError(null);

      // Check if encryption key exists and is valid
      const storedKey = localStorage.getItem(STORAGE_KEYS.ENCRYPTION_KEY);
      
      if (!storedKey) {
        // Generate new encryption key
        const newKey = await EncryptionService.generateEncryptionKey();
        localStorage.setItem(STORAGE_KEYS.ENCRYPTION_KEY, newKey);
        setIsInitialized(true);
        return true;
      }

      // Validate existing key
      const isValid = await EncryptionService.validateEncryptionKey(storedKey);
      if (!isValid) {
        // Key is invalid, generate new one
        const newKey = await EncryptionService.generateEncryptionKey();
        localStorage.setItem(STORAGE_KEYS.ENCRYPTION_KEY, newKey);
      }

      setIsInitialized(true);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize encryption');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Encrypt message content
  const encryptMessage = useCallback(async (content: string): Promise<string | null> => {
    if (!user || !isInitialized) return null;

    try {
      const key = localStorage.getItem(STORAGE_KEYS.ENCRYPTION_KEY);
      if (!key) throw new Error('Encryption key not found');

      return await EncryptionService.encryptMessage(content, key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to encrypt message');
      return null;
    }
  }, [user, isInitialized]);

  // Decrypt message content
  const decryptMessage = useCallback(async (encryptedContent: string): Promise<string | null> => {
    if (!user || !isInitialized) return null;

    try {
      const key = localStorage.getItem(STORAGE_KEYS.ENCRYPTION_KEY);
      if (!key) throw new Error('Encryption key not found');

      return await EncryptionService.decryptMessage(encryptedContent, key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decrypt message');
      return null;
    }
  }, [user, isInitialized]);

  // Encrypt file
  const encryptFile = useCallback(async (file: File): Promise<{ encryptedData: ArrayBuffer; encryptedKey: string } | null> => {
    if (!user || !isInitialized) return null;

    try {
      const key = localStorage.getItem(STORAGE_KEYS.ENCRYPTION_KEY);
      if (!key) throw new Error('Encryption key not found');

      return await EncryptionService.encryptFile(file, key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to encrypt file');
      return null;
    }
  }, [user, isInitialized]);

  // Decrypt file
  const decryptFile = useCallback(async (
    encryptedData: ArrayBuffer, 
    encryptedKey: string
  ): Promise<Blob | null> => {
    if (!user || !isInitialized) return null;

    try {
      const key = localStorage.getItem(STORAGE_KEYS.ENCRYPTION_KEY);
      if (!key) throw new Error('Encryption key not found');

      return await EncryptionService.decryptFile(encryptedData, key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decrypt file');
      return null;
    }
  }, [user, isInitialized]);

  // Rotate encryption key
  const rotateKey = useCallback(async (): Promise<boolean> => {
    if (!user) return false;

    try {
      setIsLoading(true);
      
      const newKey = await EncryptionService.generateEncryptionKey();
      localStorage.setItem(STORAGE_KEYS.ENCRYPTION_KEY, newKey);
      
      // Note: In a real app, you'd want to re-encrypt existing data with the new key
      // This is a simplified implementation
      
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate key');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Initialize encryption on mount
  useEffect(() => {
    if (user && !isInitialized) {
      initializeEncryption();
    }
  }, [user, isInitialized, initializeEncryption]);

  return {
    isInitialized,
    isLoading,
    error,
    initializeEncryption,
    encryptMessage,
    decryptMessage,
    encryptFile,
    decryptFile,
    rotateKey,
    clearError: () => setError(null),
  };
}

// Hook for backup and restore operations
export function useBackup() {
  const { user } = useAuth();
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create backup
  const createBackup = useCallback(async (): Promise<{ success: boolean; backupId?: string; error?: string }> => {
    if (!user) return { success: false, error: 'User not authenticated' };

    try {
      setIsBackingUp(true);
      setError(null);

      // This would typically call an API endpoint to create a backup
      // For now, we'll simulate the backup process
      
      const backupData = {
        userId: user.id,
        timestamp: new Date().toISOString(),
        data: {
          // Include user's conversations, messages, settings, etc.
          conversations: [],
          messages: [],
          settings: {},
        },
      };

      // Simulate backup process
      await new Promise(resolve => setTimeout(resolve, 2000));

      // In a real implementation, this would upload to a secure backup service
      const backupId = `backup_${Date.now()}_${user.id}`;
      
      // Store backup metadata locally for now
      localStorage.setItem(`backup_${backupId}`, JSON.stringify(backupData));

      return { success: true, backupId };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create backup';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsBackingUp(false);
    }
  }, [user]);

  // List available backups
  const listBackups = useCallback(async (): Promise<{ id: string; timestamp: string; size: number }[]> => {
    if (!user) return [];

    try {
      const backups = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith('backup_')) {
          try {
            const backupData = JSON.parse(localStorage.getItem(key) || '{}');
            backups.push({
              id: key.replace('backup_', ''),
              timestamp: backupData.timestamp || '',
              size: JSON.stringify(backupData).length,
            });
          } catch (e) {
            // Skip invalid backup entries
          }
        }
      }
      
      return backups.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list backups');
      return [];
    }
  }, [user]);

  // Restore from backup
  const restoreFromBackup = useCallback(async (backupId: string): Promise<boolean> => {
    if (!user) return false;

    try {
      setIsRestoring(true);
      setError(null);

      const backupData = localStorage.getItem(`backup_${backupId}`);
      if (!backupData) {
        throw new Error('Backup not found');
      }

      const backup = JSON.parse(backupData);
      
      // Validate backup belongs to current user
      if (backup.userId !== user.id) {
        throw new Error('Backup does not belong to current user');
      }

      // Simulate restore process
      await new Promise(resolve => setTimeout(resolve, 2000));

      // In a real implementation, this would restore the data to the database
      // For now, we'll just return success
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to restore backup';
      setError(errorMessage);
      return false;
    } finally {
      setIsRestoring(false);
    }
  }, [user]);

  // Delete backup
  const deleteBackup = useCallback(async (backupId: string): Promise<boolean> => {
    if (!user) return false;

    try {
      localStorage.removeItem(`backup_${backupId}`);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete backup');
      return false;
    }
  }, [user]);

  // Auto-backup functionality
  const scheduleAutoBackup = useCallback((interval: 'daily' | 'weekly' | 'monthly') => {
    if (!user) return;

    const key = `auto_backup_${user.id}_${interval}`;
    localStorage.setItem(key, new Date().toISOString());
    
    // In a real implementation, this would set up a background job
    console.log(`Auto-backup scheduled: ${interval}`);
  }, [user]);

  return {
    isBackingUp,
    isRestoring,
    error,
    createBackup,
    listBackups,
    restoreFromBackup,
    deleteBackup,
    scheduleAutoBackup,
    clearError: () => setError(null),
  };
}

// Hook for typing indicators
export function useTyping(conversationId?: string) {
  const { user } = useAuth();
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  // Start typing indicator
  const startTyping = useCallback(() => {
    if (!user || !conversationId) return;

    setIsTyping(true);
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    // Set timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
    }, 3000); // Stop typing after 3 seconds of inactivity
  }, [user, conversationId]);

  // Stop typing indicator
  const stopTyping = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    setIsTyping(false);
  }, []);

  // Check if user is currently typing
  const isUserTyping = useCallback((userId: string) => {
    return typingUsers.includes(userId);
  }, [typingUsers]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  return {
    isTyping,
    typingUsers,
    startTyping,
    stopTyping,
    isUserTyping,
  };
}

// Hook for notifications
export function useNotifications() {
  const [notifications, setNotifications] = useState<{
    id: string;
    title: string;
    message: string;
    type: 'info' | 'success' | 'warning' | 'error';
    timestamp: Date;
    read: boolean;
  }[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Add notification
  const addNotification = useCallback((notification: Omit<typeof notifications[0], 'id' | 'timestamp' | 'read'>) => {
    const newNotification = {
      ...notification,
      id: crypto.randomUUID(),
      timestamp: new Date(),
      read: false,
    };
    
    setNotifications(prev => [newNotification, ...prev]);
    setUnreadCount(prev => prev + 1);
    
    return newNotification.id;
  }, []);

  // Mark notification as read
  const markAsRead = useCallback((id: string) => {
    setNotifications(prev => 
      prev.map(notif => 
        notif.id === id ? { ...notif, read: true } : notif
      )
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  }, []);

  // Mark all notifications as read
  const markAllAsRead = useCallback(() => {
    setNotifications(prev => prev.map(notif => ({ ...notif, read: true })));
    setUnreadCount(0);
  }, []);

  // Remove notification
  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => {
      const notification = prev.find(n => n.id === id);
      if (notification && !notification.read) {
        setUnreadCount(count => Math.max(0, count - 1));
      }
      return prev.filter(n => n.id !== id);
    });
  }, []);

  // Clear all notifications
  const clearAll = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  return {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAll,
  };
}

// Hook for media recording (voice messages)
export function useMediaRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const durationIntervalRef = useRef<NodeJS.Timeout>();

  // Start recording
  const startRecording = useCallback(async () => {
    try {
      setError(null);
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100,
        } 
      });
      
      streamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus',
      });
      
      mediaRecorderRef.current = mediaRecorder;
      
      const audioChunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        setAudioBlob(audioBlob);
        setIsRecording(false);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorder.start();
      setIsRecording(true);
      setDuration(0);
      
      // Start duration timer
      durationIntervalRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start recording');
    }
  }, []);

  // Stop recording
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
    }
  }, []);

  // Cancel recording
  const cancelRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
    }
    
    setIsRecording(false);
    setAudioBlob(null);
    setDuration(0);
  }, []);

  // Reset recording
  const resetRecording = useCallback(() => {
    setAudioBlob(null);
    setDuration(0);
    setError(null);
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
    };
  }, []);

  return {
    isRecording,
    audioBlob,
    duration,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    resetRecording,
  };
}
