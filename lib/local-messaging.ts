// Local messaging service for device-only message storage
import { EncryptionService } from './encryption';

interface LocalMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  encrypted_content: string;
  encrypted_key: string;
  iv: string;
  created_at: string;
  decrypted_content?: string;
  sender?: any;
  status: 'sent' | 'delivered' | 'read';
}

interface ConversationData {
  id: string;
  is_group: boolean;
  name: string | null;
  created_at: string;
  participants: string[];
  last_message_at?: string;
  archived?: boolean;
}

export class LocalMessagingService {
  static readonly MESSAGES_KEY = 'local_messages';
  static readonly CONVERSATIONS_KEY = 'local_conversations';
  static readonly BACKUP_PIN_KEY = 'backup_pin_hash';

  // Generate device-specific key for local encryption
  private static async generateDeviceKey(): Promise<CryptoKey> {
    const stored = localStorage.getItem('device_key');
    if (stored) {
      return await EncryptionService.importPrivateKey(stored);
    }
    
    const keyPair = await EncryptionService.generateKeyPair();
    const privateKeyStr = await EncryptionService.exportPrivateKey(keyPair.privateKey);
    localStorage.setItem('device_key', privateKeyStr);
    return keyPair.privateKey;
  }

  // Store encrypted message locally
  static async storeMessage(message: LocalMessage): Promise<void> {
    const messages = this.getAllMessages();
    messages.push(message);
    
    // Limit local storage to prevent browser quota issues (keep last 1000 messages per conversation)
    const messagesByConversation = new Map<string, LocalMessage[]>();
    messages.forEach(msg => {
      if (!messagesByConversation.has(msg.conversation_id)) {
        messagesByConversation.set(msg.conversation_id, []);
      }
      messagesByConversation.get(msg.conversation_id)!.push(msg);
    });

    // Keep only last 1000 messages per conversation
    const limitedMessages: LocalMessage[] = [];
    messagesByConversation.forEach((convMessages, convId) => {
      const sorted = convMessages.sort((a, b) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      const last1000 = sorted.slice(-1000);
      limitedMessages.push(...last1000);
    });

    localStorage.setItem(this.MESSAGES_KEY, JSON.stringify(limitedMessages));
  }

  // Get messages for a conversation
  static async getMessages(conversationId: string): Promise<LocalMessage[]> {
    const messages = this.getAllMessages();
    return messages
      .filter(msg => msg.conversation_id === conversationId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }

  // Get all messages
  static getAllMessages(): LocalMessage[] {
    const stored = localStorage.getItem(this.MESSAGES_KEY);
    return stored ? JSON.parse(stored) : [];
  }

  // Store conversation locally
  static storeConversation(conversation: ConversationData): void {
    const conversations = this.getAllConversations();
    const existingIndex = conversations.findIndex(c => c.id === conversation.id);
    
    if (existingIndex >= 0) {
      conversations[existingIndex] = conversation;
    } else {
      conversations.push(conversation);
    }
    
    localStorage.setItem(this.CONVERSATIONS_KEY, JSON.stringify(conversations));
  }

  // Get all conversations
  static getAllConversations(): ConversationData[] {
    const stored = localStorage.getItem(this.CONVERSATIONS_KEY);
    return stored ? JSON.parse(stored) : [];
  }

  // Get conversation by ID
  static getConversation(conversationId: string): ConversationData | null {
    const conversations = this.getAllConversations();
    return conversations.find(c => c.id === conversationId) || null;
  }

  // Remove conversation
  static removeConversation(conversationId: string): void {
    const conversations = this.getAllConversations();
    const filtered = conversations.filter(c => c.id !== conversationId);
    localStorage.setItem(this.CONVERSATIONS_KEY, JSON.stringify(filtered));

    // Also remove messages for this conversation
    const messages = this.getAllMessages();
    const filteredMessages = messages.filter(m => m.conversation_id !== conversationId);
    localStorage.setItem(this.MESSAGES_KEY, JSON.stringify(filteredMessages));
  }

  // Update message status
  static async updateMessageStatus(messageId: string, status: LocalMessage['status']): Promise<void> {
    const messages = this.getAllMessages();
    const messageIndex = messages.findIndex(m => m.id === messageId);
    
    if (messageIndex >= 0) {
      messages[messageIndex].status = status;
      localStorage.setItem(this.MESSAGES_KEY, JSON.stringify(messages));
    }
  }

  // Search messages
  static searchMessages(query: string, conversationId?: string): LocalMessage[] {
    const messages = this.getAllMessages();
    return messages
      .filter(msg => {
        if (conversationId && msg.conversation_id !== conversationId) return false;
        if (!msg.decrypted_content) return false;
        return msg.decrypted_content.toLowerCase().includes(query.toLowerCase());
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  // Backup to cloud (encrypted with PIN) - Uses Supabase Storage
  static async createBackup(pin: string, messages: LocalMessage[], conversations: ConversationData[]): Promise<{ success: boolean; message: string }> {
    try {
      // Hash the PIN for security
      const encoder = new TextEncoder();
      const data = encoder.encode(pin);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const pinHash = Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      localStorage.setItem(this.BACKUP_PIN_KEY, pinHash);

      // Encrypt backup data with PIN-derived key
      const pinKey = await this.deriveKeyFromPin(pin);
      const backupData = {
        messages,
        conversations,
        timestamp: new Date().toISOString(),
        version: '2.0' // Updated version for cloud backup
      };

      const encrypted = await EncryptionService.encryptMessage(
        JSON.stringify(backupData), 
        pinKey
      );

      // Store in localStorage as legacy fallback
      localStorage.setItem('encrypted_backup', JSON.stringify({
        data: encrypted.encrypted,
        iv: encrypted.iv
      }));

      // Also trigger cloud backup via KeyManagementService
      const { KeyManagementService } = await import('./key-management');
      const cloudResult = await KeyManagementService.createCompleteBackup(pin, true);
      
      if (cloudResult.success) {
        return { 
          success: true, 
          message: 'Backup created successfully (cloud + local)' 
        };
      } else {
        // Cloud backup failed, but local backup succeeded
        return { 
          success: true, 
          message: 'Backup created locally (cloud backup failed)' 
        };
      }

    } catch (error) {
      return {
        success: false,
        message: `Backup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Restore from backup - Try cloud first, then local fallback
  static async restoreBackup(pin: string): Promise<{ messages: LocalMessage[], conversations: ConversationData[] } | null> {
    try {
      // First try to restore from cloud backup
      const { KeyManagementService } = await import('./key-management');
      const cloudResult = await KeyManagementService.restoreFromBackup(pin);
      
      if (cloudResult.success && cloudResult.restoredMessages) {
        // Cloud restore successful
        const messages = this.getAllMessages();
        const conversations = this.getAllConversations();
        return { messages, conversations };
      }
      
      // Cloud restore failed, try local backup
      const pinHash = localStorage.getItem(this.BACKUP_PIN_KEY);
      if (!pinHash) return null;

      // Verify PIN
      const encoder = new TextEncoder();
      const data = encoder.encode(pin);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const inputHash = Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      if (inputHash !== pinHash) {
        throw new Error('Invalid PIN');
      }

      // Decrypt local backup
      const backupStr = localStorage.getItem('encrypted_backup');
      if (!backupStr) return null;

      const backup = JSON.parse(backupStr);
      const pinKey = await this.deriveKeyFromPin(pin);

      const decrypted = await EncryptionService.decryptMessage(
        backup.data,
        backup.iv,
        pinKey
      );

      const backupData = JSON.parse(decrypted);
      return {
        messages: backupData.messages || [],
        conversations: backupData.conversations || []
      };
      
    } catch (error) {
      console.error('Restore failed:', error);
      return null;
    }
  }

  // Derive encryption key from PIN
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

  // Check if backup exists - Check both cloud and local
  static async hasBackup(): Promise<{ hasBackup: boolean; hasCloudBackup: boolean; hasLocalBackup: boolean }> {
    console.log('💾 Checking backup availability...');
    
    // Check for local backup (PIN hash indicates backup exists)
    const hasLocalBackup = localStorage.getItem(this.BACKUP_PIN_KEY) !== null;
    
    let hasCloudBackup = false;
    try {
      const { KeyManagementService } = await import('./key-management');
      const cloudBackups = await KeyManagementService.getCloudBackups();
      hasCloudBackup = cloudBackups.length > 0;
      console.log('☁️ Cloud backups found:', cloudBackups.length);
    } catch (error) {
      // Ignore cloud backup check errors
      console.warn('⚠️ Cloud backup check failed:', error);
      hasCloudBackup = false;
    }
    
    const hasBackup = hasLocalBackup || hasCloudBackup;
    
    console.log('📊 Backup status:', {
      hasBackup,
      hasCloudBackup, 
      hasLocalBackup
    });
    
    return {
      hasBackup,
      hasCloudBackup,
      hasLocalBackup
    };
  }

  // Clear all local data
  static clearAllData(): void {
    localStorage.removeItem(this.MESSAGES_KEY);
    localStorage.removeItem(this.CONVERSATIONS_KEY);
    localStorage.removeItem(this.BACKUP_PIN_KEY);
    localStorage.removeItem('encrypted_backup');
    localStorage.removeItem('device_key');
  }

  // Get storage usage info
  static getStorageInfo(): { messagesCount: number, conversationsCount: number, estimatedSize: string } {
    const messages = this.getAllMessages();
    const conversations = this.getAllConversations();
    
    const messagesSize = JSON.stringify(messages).length;
    const conversationsSize = JSON.stringify(conversations).length;
    const totalSize = messagesSize + conversationsSize;
    
    let sizeStr = '';
    if (totalSize < 1024) sizeStr = `${totalSize} B`;
    else if (totalSize < 1024 * 1024) sizeStr = `${(totalSize / 1024).toFixed(1)} KB`;
    else sizeStr = `${(totalSize / (1024 * 1024)).toFixed(1)} MB`;

    return {
      messagesCount: messages.length,
      conversationsCount: conversations.length,
      estimatedSize: sizeStr
    };
  }
}