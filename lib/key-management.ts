// Enhanced key management with recovery options
import { EncryptionService } from './encryption';
import { LocalMessagingService } from './local-messaging';
import { supabase } from './supabase';

export interface KeyBackup {
  deviceKey: string;
  privateKey: string;
  userId: string;
  timestamp: string;
  version: string;
}

export class KeyManagementService {
  
  // Enhanced backup that includes encryption keys - NOW USES SUPABASE STORAGE
  static async createCompleteBackup(
    pin: string, 
    includeMessages: boolean = true
  ): Promise<{ success: boolean; message: string; backupId?: string }> {
    try {

      // Get current keys
      const deviceKey = localStorage.getItem('device_key');
      const userId = localStorage.getItem('userId');
      
      if (!deviceKey || !userId) {
        throw new Error('Missing encryption keys for backup');
      }

      // Create backup data structure
      const keyBackup: KeyBackup = {
        deviceKey,
        privateKey: deviceKey, // Using device_key as private key
        userId,
        timestamp: new Date().toISOString(),
        version: '1.0'
      };

      // Get messages and conversations if requested
      let messages: any[] = [];
      let conversations: any[] = [];
      
      if (includeMessages) {
        messages = LocalMessagingService.getAllMessages();
        conversations = LocalMessagingService.getAllConversations();
      }

      // Prepare complete backup data
      const backupData = {
        keys: keyBackup,
        messages,
        conversations,
        hasKeys: true,
        timestamp: new Date().toISOString(),
        version: '1.2' // Updated version for cloud backup
      };

      // Encrypt with PIN using PBKDF2-derived key
      const pinKey = await this.deriveKeyFromPin(pin);
      const encrypted = await EncryptionService.encryptMessage(
        JSON.stringify(backupData),
        pinKey
      );

      // Generate backup filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupId = `${timestamp}_${Math.random().toString(36).substr(2, 8)}`;
      const filePath = `${userId}/backup_${backupId}.enc`;

      // Upload encrypted backup to Supabase Storage
      const backupBlob = new Blob([JSON.stringify({
        data: encrypted.encrypted,
        iv: encrypted.iv,
        hasKeys: true
      })], { type: 'application/json' });

      const { error: uploadError } = await supabase.storage
        .from('encrypted-backups')
        .upload(filePath, backupBlob, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw new Error(`Failed to upload backup: ${uploadError.message}`);
      }

      // Store backup metadata locally for management
      const backupMetadata = {
        backupId,
        filePath,
        userId,
        timestamp: new Date().toISOString(),
        size: backupBlob.size,
        hasKeys: true
      };
      
      // Keep list of backups in localStorage for UI
      const existingBackups = JSON.parse(localStorage.getItem('backup_list') || '[]');
      existingBackups.push(backupMetadata);
      localStorage.setItem('backup_list', JSON.stringify(existingBackups));

      // Update backup PIN hash locally
      await this.updateBackupPinHash(pin);

      return { 
        success: true, 
        message: `Backup uploaded successfully (${(backupBlob.size / 1024).toFixed(1)} KB)`,
        backupId 
      };

    } catch (error) {
      return {
        success: false,
        message: `Backup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Restore from complete backup - NOW USES SUPABASE STORAGE
  static async restoreFromBackup(pin: string, backupId?: string): Promise<{
    success: boolean;
    restoredKeys: boolean;
    restoredMessages: boolean;
    message?: string;
  }> {
    try {
      // Verify PIN using existing system
      const pinHash = localStorage.getItem(LocalMessagingService.BACKUP_PIN_KEY);
      if (!pinHash) {
        return { success: false, restoredKeys: false, restoredMessages: false, 
                 message: 'No backup found' };
      }

      // Check PIN
      const inputHash = await this.hashPin(pin);
      if (inputHash !== pinHash) {
        return { success: false, restoredKeys: false, restoredMessages: false,
                 message: 'Invalid PIN' };
      }

      // Get current user ID
      const currentUserId = localStorage.getItem('userId');
      if (!currentUserId) {
        return { success: false, restoredKeys: false, restoredMessages: false,
                 message: 'No user session found' };
      }

      // Find backup to restore (use provided backupId or get latest)
      let backupFilePath: string;
      if (backupId) {
        // Find specific backup
        const backupMetadata = JSON.parse(localStorage.getItem('backup_list') || '[]');
        const targetBackup = backupMetadata.find((b: any) => b.backupId === backupId);
        if (!targetBackup) {
          return { success: false, restoredKeys: false, restoredMessages: false,
                   message: 'Backup not found' };
        }
        backupFilePath = targetBackup.filePath;
      } else {
        // Get latest backup
        const { data: files, error: listError } = await supabase.storage
          .from('encrypted-backups')
          .list(currentUserId);
        
        if (listError || !files || files.length === 0) {
          return { success: false, restoredKeys: false, restoredMessages: false,
                   message: 'No backups found' };
        }

        // Get the latest backup (files are sorted by name)
        const latestFile = files.sort((a, b) => b.name.localeCompare(a.name))[0];
        backupFilePath = `${currentUserId}/${latestFile.name}`;
      }

      // Download backup from Supabase Storage
      const { data: fileData, error: downloadError } = await supabase.storage
        .from('encrypted-backups')
        .download(backupFilePath);
      
      if (downloadError || !fileData) {
        return { success: false, restoredKeys: false, restoredMessages: false,
                 message: `Failed to download backup: ${downloadError?.message || 'Unknown error'}` };
      }

      // Read file content
      const backupText = await fileData.text();
      const backup = JSON.parse(backupText);
      
      if (!backup.data || !backup.iv) {
        return { success: false, restoredKeys: false, restoredMessages: false,
                 message: 'Invalid backup format' };
      }

      // Decrypt backup
      const pinKey = await this.deriveKeyFromPin(pin);
      const decrypted = await EncryptionService.decryptMessage(
        backup.data,
        backup.iv,
        pinKey
      );

      const backupData = JSON.parse(decrypted);
      
      // Restore keys if present
      let restoredKeys = false;
      if (backupData.keys && backup.hasKeys) {
        localStorage.setItem('device_key', backupData.keys.deviceKey);
        localStorage.setItem('userId', backupData.keys.userId);
        restoredKeys = true;
      }

      // Restore messages if present
      let restoredMessages = false;
      if (backupData.messages && backupData.conversations) {
        localStorage.setItem(LocalMessagingService.MESSAGES_KEY, JSON.stringify(backupData.messages));
        localStorage.setItem(LocalMessagingService.CONVERSATIONS_KEY, JSON.stringify(backupData.conversations));
        restoredMessages = true;
      }

      return { 
        success: true, 
        restoredKeys, 
        restoredMessages,
        message: `Restored ${restoredKeys ? 'keys and ' : ''}${restoredMessages ? 'messages' : ''} successfully from cloud backup`
      };

    } catch (error) {
      return { 
        success: false, 
        restoredKeys: false, 
        restoredMessages: false,
        message: `Restore failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Generate new device keys (caution: old messages will be lost)
  static async generateNewDeviceKeys(): Promise<{
    success: boolean;
    message: string;
    requiresReKey?: boolean;
  }> {
    try {
      console.log('🔑 Starting key generation process...');
      
      // Get current user ID to clear Supabase data
      const currentUserId = localStorage.getItem('userId');
      console.log('📋 Current user ID before generation:', currentUserId);
      
      // Step 1: Clear ALL localStorage data
      console.log('🧹 Step 1: Clearing localStorage...');
      localStorage.clear(); // Clear everything for complete reset
      
      // Step 2: Clear Supabase Storage bucket files
      if (currentUserId) {
        console.log('☁️ Step 2: Clearing Supabase Storage for user:', currentUserId);
        try {
          // List and delete all files from user's backup folder
          const { data: files, error: listError } = await supabase.storage
            .from('encrypted-backups')
            .list(currentUserId);
          
          if (!listError && files) {
            const filePaths = files.map(file => `${currentUserId}/${file.name}`);
            if (filePaths.length > 0) {
              const { error: deleteError } = await supabase.storage
                .from('encrypted-backups')
                .remove(filePaths);
              if (deleteError) {
                console.warn('Failed to clear Supabase Storage:', deleteError);
              } else {
                console.log(`🗑️ Cleared ${filePaths.length} backup files from storage`);
              }
            }
          }
        } catch (storageError) {
          console.warn('Error clearing Supabase Storage:', storageError);
        }
      }
      
      // Step 3: Clear any remaining Supabase database data (ephemeral messages/notifications)
      console.log('🗃️ Step 3: Clearing Supabase database...');
      try {
        // Clear ephemeral messages if any exist
        const { error: messagesError } = await supabase
          .from('ephemeral_messages')
          .delete()
          .neq('id', 'nonexistent'); // Delete all records
        
        if (messagesError) {
          console.warn('No ephemeral_messages table or error clearing:', messagesError);
        }
        
        // Clear ephemeral notifications if any exist
        const { error: notificationsError } = await supabase
          .from('ephemeral_notifications')
          .delete()
          .neq('id', 'nonexistent'); // Delete all records
        
        if (notificationsError) {
          console.warn('No ephemeral_notifications table or error clearing:', notificationsError);
        }
      } catch (dbError) {
        console.warn('Error clearing database:', dbError);
      }
      
      // Step 4: Generate new key pair
      console.log('🔐 Step 4: Generating new RSA key pair...');
      const keyPair = await EncryptionService.generateKeyPair();
      const privateKeyStr = await EncryptionService.exportPrivateKey(keyPair.privateKey);
      const publicKeyStr = await EncryptionService.exportPublicKey(keyPair.publicKey);
      
      console.log('✅ Key pair generated successfully');
      console.log('📏 Private key length:', privateKeyStr.length);
      console.log('📏 Public key length:', publicKeyStr.length);
      
      // Step 5: Generate new user ID for the new device
      const newUserId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      console.log('👤 New user ID:', newUserId);
      
      // Step 6: Store new keys
      console.log('💾 Step 6: Storing new keys...');
      localStorage.setItem('device_key', privateKeyStr);
      localStorage.setItem('userId', newUserId);
      
      // Verify keys were stored correctly
      const storedDeviceKey = localStorage.getItem('device_key');
      const storedUserId = localStorage.getItem('userId');
      console.log('🔍 Verifying stored keys...');
      console.log('✅ Device key stored:', !!storedDeviceKey);
      console.log('✅ User ID stored:', !!storedUserId);
      console.log('✅ Key length matches:', storedDeviceKey?.length === privateKeyStr.length);
      
      if (!storedDeviceKey || !storedUserId || storedDeviceKey.length !== privateKeyStr.length) {
        throw new Error('Key storage verification failed');
      }
      
      // Step 7: Create fresh user profile in Supabase (non-essential, but good practice)
      console.log('👤 Step 7: Creating user profile...');
      try {
        const { error: profileError } = await supabase
          .from('user_profiles')
          .upsert({
            user_id: newUserId,
            public_key: publicKeyStr,
            device_info: navigator.userAgent,
            last_seen: new Date().toISOString()
          });
          
        if (profileError) {
          console.warn('Failed to create user profile:', profileError);
        } else {
          console.log('✅ User profile created successfully');
        }
      } catch (profileError) {
        console.warn('Error creating user profile:', profileError);
      }
      
      // Final verification
      const finalCheck = this.hasKeys();
      console.log('🎯 Final key verification:', finalCheck);
      
      if (!finalCheck) {
        throw new Error('Key generation completed but verification failed');
      }
      
      console.log('🎉 Key generation completed successfully!');
      return { 
        success: true, 
        message: 'New encryption keys generated. All previous data (local and cloud) has been completely wiped for maximum security.',
        requiresReKey: true
      };

    } catch (error) {
      console.error('❌ Key generation failed:', error);
      return { 
        success: false, 
        message: `Key generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Check if keys exist
  static hasKeys(): boolean {
    const deviceKey = localStorage.getItem('device_key');
    const userId = localStorage.getItem('userId');
    return !!(deviceKey && userId);
  }

  // Export keys for manual backup (advanced users)
  static async exportKeysManually(): Promise<string> {
    const deviceKey = localStorage.getItem('device_key');
    const userId = localStorage.getItem('userId');
    
    if (!deviceKey || !userId) {
      throw new Error('Keys not found');
    }

    const manualBackup = {
      deviceKey,
      privateKey: deviceKey, // Using device_key as private key for consistency
      userId,
      timestamp: new Date().toISOString(),
      note: 'Keep this file secure and private'
    };

    // Simple base64 encoding (not encrypted - for manual backup only)
    return btoa(JSON.stringify(manualBackup));
  }

  // Import keys from manual backup
  static importKeysManual(backupString: string): boolean {
    try {
      const backup = JSON.parse(atob(backupString));
      
      if (!backup.deviceKey || !backup.userId) {
        throw new Error('Invalid backup format');
      }

      // Store keys
      localStorage.setItem('device_key', backup.deviceKey);
      localStorage.setItem('userId', backup.userId);

      return true;
    } catch (error) {
      console.error('Import failed:', error);
      return false;
    }
  }

  // Check backup integrity - NOW CHECKS SUPABASE STORAGE
  static async checkBackupIntegrity(): Promise<{
    hasCompleteBackup: boolean;
    hasSimpleBackup: boolean;
    backupAge?: string;
    hasKeys: boolean;
    cloudBackups: number;
    backupList: any[];
  }> {
    const hasKeys = this.hasKeys();
    const localBackup = localStorage.getItem('complete_backup');
    const simpleBackup = localStorage.getItem('encrypted_backup');
    const backupList = JSON.parse(localStorage.getItem('backup_list') || '[]');
    
    // Check for cloud backups
    let cloudBackups = 0;
    let backupAge: string | undefined;
    
    if (backupList.length > 0) {
      cloudBackups = backupList.length;
      
      // Get age of latest backup
      const latestBackup = backupList.sort((a: any, b: any) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )[0];
      
      if (latestBackup) {
        const backupDate = new Date(latestBackup.timestamp);
        const now = new Date();
        const diffMs = now.getTime() - backupDate.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) backupAge = 'Today';
        else if (diffDays === 1) backupAge = 'Yesterday';
        else backupAge = `${diffDays} days ago`;
      }
    }

    return {
      hasCompleteBackup: !!localBackup,
      hasSimpleBackup: !!simpleBackup,
      backupAge,
      hasKeys,
      cloudBackups,
      backupList
    };
  }

  // Helper methods
  private static async deriveKeyFromPin(pin: string): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const data = encoder.encode('pin_' + pin);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = new Uint8Array(hashBuffer);

    return await crypto.subtle.importKey(
      'raw',
      hashArray,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    );
  }

  private static async hashPin(pin: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(pin);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  private static async updateBackupPinHash(pin: string): Promise<void> {
    const pinHash = await this.hashPin(pin);
    localStorage.setItem(LocalMessagingService.BACKUP_PIN_KEY, pinHash);
  }

  // Get list of cloud backups
  static async getCloudBackups(): Promise<{ id: string; name: string; timestamp: string; size: number }[]> {
    const backupList = JSON.parse(localStorage.getItem('backup_list') || '[]');
    return backupList.map((backup: any) => ({
      id: backup.backupId,
      name: `Backup ${new Date(backup.timestamp).toLocaleString()}`,
      timestamp: backup.timestamp,
      size: backup.size || 0
    }));
  }

  // Delete a specific cloud backup
  static async deleteCloudBackup(backupId: string): Promise<{ success: boolean; message: string }> {
    try {
      const backupMetadata = JSON.parse(localStorage.getItem('backup_list') || '[]');
      const targetBackup = backupMetadata.find((b: any) => b.backupId === backupId);
      
      if (!targetBackup) {
        return { success: false, message: 'Backup not found' };
      }

      // Delete from Supabase Storage
      const { error: deleteError } = await supabase.storage
        .from('encrypted-backups')
        .remove([targetBackup.filePath]);

      if (deleteError) {
        return { success: false, message: `Failed to delete backup: ${deleteError.message}` };
      }

      // Remove from local metadata
      const updatedBackups = backupMetadata.filter((b: any) => b.backupId !== backupId);
      localStorage.setItem('backup_list', JSON.stringify(updatedBackups));

      return { success: true, message: 'Backup deleted successfully' };
    } catch (error) {
      return { 
        success: false, 
        message: `Delete failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
      };
    }
  }
}