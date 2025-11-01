'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { EncryptionService } from '@/lib/encryption';
import { LocalMessagingService } from '@/lib/local-messaging';
import { KeyManagementService } from '@/lib/key-management';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Toaster } from 'sonner';
import {
  LogOut,
  Send,
  Search,
  User,
  MessageCircle,
  Paperclip,
  Lock,
  Archive,
  Trash2,
  X,
  ArrowLeft,
  MoreVertical,
  Video,
  Phone,
  Smile,
  Reply,
  Share,
  Heart,
  ThumbsUp,
  ThumbsDown,
  MoreHorizontal,
  Copy,
  Download,
  Users,
} from 'lucide-react';

interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  public_key: string;
  last_seen: string;
}

interface Conversation {
  id: string;
  is_group: boolean;
  name: string | null;
  created_at: string;
  other_user?: Profile;
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  encrypted_content: string;
  encrypted_key: string;
  iv: string;
  created_at: string;
  decrypted_content?: string;
  sender?: Profile;
  status?: 'sent' | 'delivered' | 'read';
}

export default function HomePage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(
    null
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [conversationSearchQuery, setConversationSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [archivedConversations, setArchivedConversations] = useState<Conversation[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState<string | null>(null);
  const [filteredConversations, setFilteredConversations] = useState<Conversation[]>([]);
  const [filteredArchivedConversations, setFilteredArchivedConversations] = useState<Conversation[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newConversationEmail, setNewConversationEmail] = useState('');
  const [searchingUser, setSearchingUser] = useState(false);
  const [userSearchResults, setUserSearchResults] = useState<Profile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showMessageActions, setShowMessageActions] = useState<string | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [pendingConversations, setPendingConversations] = useState<Map<string, Conversation>>(new Map());
  const [messageReactions, setMessageReactions] = useState<Map<string, Map<string, string>>>(new Map());
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [ephemeralNotifications, setEphemeralNotifications] = useState<any[]>([]);
  const [showBackupDialog, setShowBackupDialog] = useState(false);
  const [backupPin, setBackupPin] = useState('');
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [restorePin, setRestorePin] = useState('');
  const [backupInProgress, setBackupInProgress] = useState(false);
  const [restoringFromRecovery, setRestoringFromRecovery] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmDialogConfig, setConfirmDialogConfig] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [showKeyManagementDialog, setShowKeyManagementDialog] = useState(false);
  const [showKeyRecoveryDialog, setShowKeyRecoveryDialog] = useState(false);
  const [keyRecoveryInProgress, setKeyRecoveryInProgress] = useState(false);
  const [backupAvailable, setBackupAvailable] = useState<{ hasBackup: boolean; hasCloudBackup: boolean; hasLocalBackup: boolean }>({ hasBackup: false, hasCloudBackup: false, hasLocalBackup: false });
  const [keyManagementPin, setKeyManagementPin] = useState('');
  const [keyManagementInProgress, setKeyManagementInProgress] = useState(false);
  const [backupIntegrity, setBackupIntegrity] = useState<{
    hasCompleteBackup: boolean;
    hasSimpleBackup: boolean;
    backupAge?: string;
    hasKeys: boolean;
    cloudBackups?: number;
    backupList?: any[];
  }>({
    hasCompleteBackup: false,
    hasSimpleBackup: false,
    hasKeys: false
  });

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    } else if (user) {
      loadCurrentProfile();
      loadConversations();
      
      // Initial key check immediately after auth
      const initialKeyCheck = async () => {
        console.log('🔍 Initial key check on app load...');
        const hasKeys = KeyManagementService.hasKeys();
        console.log('🔑 Initial hasKeys check:', hasKeys);
        
        if (!hasKeys) {
          console.log('❌ Keys missing on initial check - will trigger recovery after profile load');
        }
      };
      
      initialKeyCheck();
    }
  }, [user, authLoading, router]);

  // Add automatic key detection after profile is loaded
  useEffect(() => {
    if (profileLoaded) {
      // Check for missing encryption keys and backup availability
      const checkKeys = async () => {
        console.log('🔍 Checking key integrity...');
        const integrity = await KeyManagementService.checkBackupIntegrity();
        console.log('📊 Key integrity result:', integrity);
        setBackupIntegrity(integrity);
        
        // Also check backup availability for restore dialog
        const backupStatus = await LocalMessagingService.hasBackup();
        console.log('💾 Backup status:', backupStatus);
        setBackupAvailable(backupStatus);
        
        if (!integrity.hasKeys) {
          console.log('❌ Keys missing - showing key recovery dialog');
          setShowKeyRecoveryDialog(true);
        } else {
          console.log('✅ Keys detected successfully');
        }
      };
      
      checkKeys();
    }
  }, [profileLoaded]);

  useEffect(() => {
    if (showArchived && user) {
      loadArchivedConversations();
    }
  }, [showArchived, user]);

  // Close message actions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showMessageActions) {
        const target = event.target as Element;
        if (!target.closest('.message-actions-panel')) {
          setShowMessageActions(null);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMessageActions]);

  // Filter conversations based on search query
  useEffect(() => {
    filterConversations();
  }, [conversations, archivedConversations, conversationSearchQuery, pendingConversations]);

  // Set up ephemeral notification polling
  useEffect(() => {
    if (!user) return;

    const pollNotifications = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('ephemeral-notifications', {
          method: 'GET'
        });

        if (error) {
          console.error('Error polling notifications:', error);
          return;
        }

        if (data?.data?.notifications) {
          const notifications = data.data.notifications;
          
          for (const notification of notifications) {
            try {
              // Decrypt the message
              const deviceKeyStr = localStorage.getItem('device_key');
              if (!deviceKeyStr) continue;

              const privateKey = await EncryptionService.importPrivateKey(deviceKeyStr);
              const aesKey = await EncryptionService.decryptKey(
                notification.encrypted_key,
                privateKey
              );
              const decrypted = await EncryptionService.decryptMessage(
                notification.encrypted_content,
                notification.iv,
                aesKey
              );
              
              // Get sender info
              const { data: senderData } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', notification.sender_id)
                .maybeSingle();

              // Create local message
              const localMessage = {
                id: notification.temp_message_id,
                conversation_id: notification.conversation_id,
                sender_id: notification.sender_id,
                encrypted_content: notification.encrypted_content,
                encrypted_key: notification.encrypted_key,
                iv: notification.iv,
                created_at: notification.created_at,
                decrypted_content: decrypted,
                sender: senderData || undefined,
                status: 'delivered' as 'sent' | 'delivered' | 'read'
              };

              // Store locally
              await LocalMessagingService.storeMessage(localMessage);
              
              // Store conversation locally if it doesn't exist
              const conversation = LocalMessagingService.getConversation(notification.conversation_id);
              if (!conversation) {
                // Create a basic conversation entry if it doesn't exist
                LocalMessagingService.storeConversation({
                  id: notification.conversation_id,
                  is_group: false,
                  name: null,
                  created_at: notification.created_at,
                  participants: [notification.sender_id, localStorage.getItem('userId') || user.id]
                });
              }

              // Add to current messages if viewing this conversation
              if (selectedConversation && notification.conversation_id === selectedConversation.id) {
                setMessages(prev => [...prev, localMessage]);
              }
            } catch (err) {
              console.error('Error processing notification:', err);
            }
          }

          // Mark all notifications as delivered
          if (notifications.length > 0) {
            const notificationIds = notifications.map((n: any) => n.id);
            await supabase.functions.invoke('ephemeral-notifications', {
              method: 'PATCH',
              body: { notificationIds }
            });
          }
        }
      } catch (err) {
        console.error('Error in notification polling:', err);
      }
    };

    // Poll every 2 seconds for new messages
    const interval = setInterval(pollNotifications, 2000);
    
    // Initial poll
    pollNotifications();

    return () => clearInterval(interval);
  }, [user, selectedConversation]);

  const filterConversations = () => {
    const query = conversationSearchQuery.toLowerCase().trim();
    
    // Combine regular conversations with pending conversations
    const allConversations = [
      ...conversations,
      ...Array.from(pendingConversations.values())
    ];
    
    if (!query) {
      setFilteredConversations(allConversations);
      setFilteredArchivedConversations(archivedConversations);
      return;
    }

    // Filter active conversations (including pending)
    const filtered = allConversations.filter(conv => 
      conv.other_user?.username?.toLowerCase().includes(query) ||
      conv.name?.toLowerCase().includes(query)
    );
    setFilteredConversations(filtered);

    // Filter archived conversations
    const filteredArchived = archivedConversations.filter(conv => 
      conv.other_user?.username?.toLowerCase().includes(query) ||
      conv.name?.toLowerCase().includes(query)
    );
    setFilteredArchivedConversations(filteredArchived);
  };

  const loadCurrentProfile = async () => {
    if (!user) {
      setProfileLoaded(true);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error loading current profile:', error);
      setProfileLoaded(true);
      return;
    }

    if (data) {
      setCurrentProfile(data);
      setProfileLoaded(true);
      console.log('Current profile loaded:', data);
    } else {
      console.log('No profile found for user:', user.id);
      
      // CRITICAL FIX: Don't auto-generate keys, show recovery dialog instead
      console.log('⚠️ No profile found - showing key recovery dialog instead of auto-generation');
      setCurrentProfile(null);
      setProfileLoaded(true);
      
      // Show key recovery dialog for missing profile/keys
      setShowKeyRecoveryDialog(true);
    }
  };

  const createUserProfile = async (keysGenerated: boolean = false) => {
    if (!user) return null;
    
    try {
      // Check if we have the user's email/username to use
      const username = user.user_metadata?.username || user.email?.split('@')[0] || `user_${user.id.slice(-8)}`;
      
      if (keysGenerated) {
        // Keys were just generated, use them
        const deviceKey = localStorage.getItem('device_key');
        if (!deviceKey) {
          throw new Error('Device key not found after generation');
        }
        
        // Convert device key to public key for profile
        const privateKey = await EncryptionService.importPrivateKey(deviceKey);
        const keyPair = {
          privateKey,
          publicKey: privateKey // This is a simplified approach
        };
        
        const publicKey = await EncryptionService.exportPublicKey(keyPair.publicKey);
        
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            username,
            public_key: publicKey,
            last_seen: new Date().toISOString(),
            avatar_url: null,
          })
          .select()
          .single();

        if (createError) {
          console.error('Error creating profile:', createError);
          throw createError;
        } else {
          console.log('Profile created successfully:', newProfile);
          setCurrentProfile(newProfile);
          return newProfile;
        }
      } else {
        // Keys already exist, use them
        const deviceKey = localStorage.getItem('device_key');
        if (!deviceKey) {
          throw new Error('Device key not found - this should not happen after key recovery');
        }
        
        const privateKey = await EncryptionService.importPrivateKey(deviceKey);
        const publicKey = await EncryptionService.exportPublicKey(privateKey);
        
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            username,
            public_key: publicKey,
            last_seen: new Date().toISOString(),
            avatar_url: null,
          })
          .select()
          .single();

        if (createError) {
          console.error('Error creating profile:', createError);
          throw createError;
        } else {
          console.log('Profile created successfully:', newProfile);
          setCurrentProfile(newProfile);
          return newProfile;
        }
      }
    } catch (profileError) {
      console.error('Failed to create profile:', profileError);
      throw profileError;
    }
  };

  const loadConversations = async () => {
    if (!user) return;

    // Load conversations from local storage (migrated from database)
    const localConversations = LocalMessagingService.getAllConversations();
    
    // Convert local conversations to UI format and fetch user profiles for other users
    const conversationsWithUsers = await Promise.all(
      localConversations
        .filter(conv => !conv.archived) // Exclude archived conversations
        .map(async (conv) => {
          // Find other participants (not current user)
          const otherUserIds = conv.participants.filter(id => id !== user.id);
          
          if (otherUserIds.length > 0) {
            // Fetch profile for the other user
            const { data: profile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', otherUserIds[0])
              .maybeSingle();

            return {
              id: conv.id,
              is_group: conv.is_group,
              name: conv.name,
              created_at: conv.created_at,
              other_user: profile || undefined,
            };
          }

          return {
            id: conv.id,
            is_group: conv.is_group,
            name: conv.name,
            created_at: conv.created_at,
            other_user: undefined,
          };
        })
    );

    setConversations(conversationsWithUsers);
  };

  const archiveConversation = async (conversationId: string) => {
    if (!user) return;
    
    // Update conversation status to archived in local storage
    const conversation = LocalMessagingService.getConversation(conversationId);
    if (conversation) {
      // Add archived flag to the conversation
      const updatedConversation = { ...conversation, archived: true };
      LocalMessagingService.storeConversation(updatedConversation);
    }

    await loadConversations();
    setShowArchiveConfirm(null);
    if (selectedConversation?.id === conversationId) {
      setSelectedConversation(null);
    }
  };

  const deleteConversation = async (conversationId: string) => {
    if (!user) return;

    // Delete conversation and its messages from local storage
    LocalMessagingService.removeConversation(conversationId);

    await loadConversations();
    setShowDeleteConfirm(null);
    if (selectedConversation?.id === conversationId) {
      setSelectedConversation(null);
    }
  };

  const loadArchivedConversations = async () => {
    if (!user) return;

    // Load archived conversations from local storage
    const localConversations = LocalMessagingService.getAllConversations();
    
    // Filter archived conversations and convert to UI format
    const conversationsWithUsers = await Promise.all(
      localConversations
        .filter(conv => conv.archived) // Only archived conversations
        .map(async (conv) => {
          // Find other participants (not current user)
          const otherUserIds = conv.participants.filter(id => id !== user.id);
          
          if (otherUserIds.length > 0) {
            // Fetch profile for the other user
            const { data: profile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', otherUserIds[0])
              .maybeSingle();

            return {
              id: conv.id,
              is_group: conv.is_group,
              name: conv.name,
              created_at: conv.created_at,
              other_user: profile || undefined,
            };
          }

          return {
            id: conv.id,
            is_group: conv.is_group,
            name: conv.name,
            created_at: conv.created_at,
            other_user: undefined,
          };
        })
    );

    setArchivedConversations(conversationsWithUsers);
  };

  const unarchiveConversation = async (conversationId: string) => {
    const { error } = await supabase
      .from('conversations')
      .update({ archived: false })
      .eq('id', conversationId);

    if (error) {
      console.error('Error unarchiving conversation:', error);
      return;
    }

    await loadConversations();
    await loadArchivedConversations();
  };

  const loadMessages = async (conversationId: string) => {
    try {
      // Load messages from local storage
      const localMessages = await LocalMessagingService.getMessages(conversationId);
      
      const decryptedMessages = await Promise.all(
        localMessages.map(async (msg: Message) => {
          try {
            const deviceKeyStr = localStorage.getItem('device_key');
            if (!deviceKeyStr || !msg.encrypted_key) {
              return { ...msg, decrypted_content: '[Encrypted]' };
            }

            const privateKey = await EncryptionService.importPrivateKey(deviceKeyStr);
            const aesKey = await EncryptionService.decryptKey(
              msg.encrypted_key,
              privateKey
            );
            const decrypted = await EncryptionService.decryptMessage(
              msg.encrypted_content,
              msg.iv,
              aesKey
            );

            // Get sender profile from local storage or database
            const { data: senderData } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', msg.sender_id)
              .maybeSingle();

            return { ...msg, decrypted_content: decrypted, sender: senderData || undefined };
          } catch (err) {
            console.error('Decryption error:', err);
            return { ...msg, decrypted_content: '[Decryption failed]' };
          }
        })
      );

      setMessages(decryptedMessages);
    } catch (err) {
      console.error('Error loading messages from local storage:', err);
      setMessages([]);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation || !user || !profileLoaded) {
      if (!profileLoaded) {
        console.log('Profile not loaded yet, please wait...');
      }
      return;
    }

    if (!currentProfile) {
      console.error('Current profile not available');
      setLoading(false);
      alert('Your profile is not loaded. Please wait a moment and try again, or refresh the page.');
      return;
    }

    setLoading(true);

    try {
      let actualConversationId = selectedConversation.id;
      let recipientId: string;
      let participants: { user_id: string }[] = [];

      // Check if this is a pending conversation
      if (selectedConversation.id.startsWith('local_')) {
        // Create the conversation in the database first
        const recipient = selectedConversation.other_user;
        if (!recipient) {
          console.error('No recipient found for pending conversation');
          setLoading(false);
          return;
        }

        const { data: newConv, error: convError } = await supabase
          .from('conversations')
          .insert({
            is_group: false,
            name: null,
            archived: false
          })
          .select()
          .single();

        if (convError) {
          console.error('Error creating conversation:', convError);
          alert('Failed to create conversation. Please try again.');
          setLoading(false);
          return;
        }

        if (!newConv) {
          console.error('No conversation returned from database');
          setLoading(false);
          return;
        }

        // Add participants
        const { error: participantError } = await supabase
          .from('conversation_participants')
          .insert([
            { conversation_id: newConv.id, user_id: user.id },
            { conversation_id: newConv.id, user_id: recipient.id }
          ]);

        if (participantError) {
          console.error('Error adding participants:', participantError);
          // Clean up the conversation if participants insertion fails
          await supabase.from('conversations').delete().eq('id', newConv.id);
          alert('Failed to add participants. Please try again.');
          setLoading(false);
          return;
        }

        // Remove from pending conversations
        const pendingKey = `${user.id}_${recipient.id}`;
        setPendingConversations(prev => {
          const newMap = new Map(prev);
          newMap.delete(pendingKey);
          return newMap;
        });

        // Update the selected conversation with the real ID
        const updatedConversation = { ...selectedConversation, id: newConv.id };
        setSelectedConversation(updatedConversation);
        
        // Add to conversations list
        setConversations(prev => [updatedConversation, ...prev]);

        // Store conversation locally
        LocalMessagingService.storeConversation({
          id: newConv.id,
          is_group: false,
          name: null,
          created_at: newConv.created_at,
          participants: [user.id, recipient.id]
        });

        actualConversationId = newConv.id;
        recipientId = recipient.id;
        participants = [{ user_id: user.id }, { user_id: recipient.id }];
      } else {
        // This is a regular conversation
        const { data: participantsData } = await supabase
          .from('conversation_participants')
          .select('user_id')
          .eq('conversation_id', selectedConversation.id);

        if (!participantsData || participantsData.length < 2) {
          console.error('Invalid participants for conversation');
          setLoading(false);
          return;
        }

        participants = participantsData;
        // Get the recipient ID (not the current user)
        recipientId = participants.find(p => p.user_id !== user.id)?.user_id || '';
      }

      // Get the recipient's profile
      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', recipientId);

      if (!profiles || profiles.length === 0) {
        console.error('Recipient profile not found');
        setLoading(false);
        return;
      }

      const recipientProfile = profiles[0];
      
      // Get all participants' profiles (including current user and recipient)
      const allRecipientIds = participants.map(p => p.user_id);

      const { data: allProfiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', allRecipientIds);

      if (!allProfiles || allProfiles.length === 0) {
        console.error('All participant profiles not found');
        setLoading(false);
        return;
      }

      // Encrypt message locally
      const aesKey = await EncryptionService.generateAESKey();
      const { encrypted, iv } = await EncryptionService.encryptMessage(newMessage, aesKey);

      // Get current user's private key and create encrypted key for sender
      const currentUserProfile = allProfiles.find(p => p.id === user.id);
      if (!currentUserProfile) {
        console.error('Current user profile not found in all profiles');
        alert('Your user profile is not properly set up. Please try logging out and logging back in.');
        setLoading(false);
        return;
      }

      const recipientKeys = await Promise.all(
        allProfiles.map(async (profile) => {
          const publicKey = await EncryptionService.importPublicKey(profile.public_key);
          const encryptedKey = await EncryptionService.encryptKey(aesKey, publicKey);
          return {
            recipientId: profile.id,
            encryptedKey,
          };
        })
      );

      // Generate unique message ID
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const now = new Date().toISOString();

      // Store message locally immediately (optimistic updates)
      const localMessage = {
        id: messageId,
        conversation_id: actualConversationId,
        sender_id: user.id,
        encrypted_content: encrypted,
        encrypted_key: recipientKeys.find(k => k.recipientId === user.id)?.encryptedKey || '',
        iv,
        created_at: now,
        decrypted_content: newMessage,
        status: 'sent' as 'sent' | 'delivered' | 'read'
      };

      await LocalMessagingService.storeMessage(localMessage);

      // Send via ephemeral relay
      const { data, error } = await supabase.functions.invoke('ephemeral-relay', {
        body: {
          conversationId: actualConversationId,
          encryptedContent: encrypted,
          iv,
          recipientKeys,
          messageId
        },
      });

      if (error) {
        console.error('Error sending message via relay:', error);
        // Update local message status to sent (we don't have failed state)
        localMessage.status = 'sent';
      } else {
        // Update local message status to delivered
        localMessage.status = 'delivered';
        await LocalMessagingService.updateMessageStatus(messageId, 'delivered');
      }

      // Reload messages from local storage
      setNewMessage('');
      loadMessages(actualConversationId);
      
      // If this was a pending conversation, reload conversations to get the latest data
      if (selectedConversation.id.startsWith('local_')) {
        await loadConversations();
      }
    } catch (err) {
      console.error('Send message error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Message action handlers
  const copyMessageContent = (content: string) => {
    navigator.clipboard.writeText(content).then(() => {
      // You could add a toast notification here
      console.log('Message copied to clipboard');
    }).catch(err => {
      console.error('Failed to copy message:', err);
    });
  };

  const addReaction = async (messageId: string, reaction: string) => {
    if (!user) return;
    
    try {
      // Update reactions state
      setMessageReactions(prev => {
        const newMap = new Map(prev);
        const messageReactions = new Map(newMap.get(messageId) || []);
        
        // Toggle reaction (remove if exists, add if not)
        const existingReaction = messageReactions.get(user.id);
        if (existingReaction === reaction) {
          messageReactions.delete(user.id);
        } else {
          messageReactions.set(user.id, reaction);
        }
        
        newMap.set(messageId, messageReactions);
        return newMap;
      });
      
      // In a full implementation, you'd also save this to the database
      console.log(`Added reaction ${reaction} to message ${messageId}`);
      
    } catch (err) {
      console.error('Error adding reaction:', err);
    }
  };

  const replyToMessage = (message: Message) => {
    // Set up reply context
    const replyPrefix = message.sender?.username ? 
      `@${message.sender.username} ` : 
      'Reply: ';
    
    setNewMessage(prev => replyPrefix + prev);
    
    // Focus the input field
    const input = document.querySelector('textarea[placeholder="Type a message..."]') as HTMLTextAreaElement;
    if (input) {
      input.focus();
    }
  };

  const searchUsers = async (query: string) => {
    if (!query.trim() || !user) {
      setUserSearchResults([]);
      return;
    }

    setSearchingUser(true);
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', `%${query}%`)
        .neq('id', user.id)
        .limit(10);

      if (data) {
        setUserSearchResults(data);
      }
    } catch (error) {
      console.error('Error searching users:', error);
    } finally {
      setSearchingUser(false);
    }
  };

  const startConversation = async (profile: Profile) => {
    if (!user) return;

    try {
      // Check if conversation already exists in database
      const { data: existingParticipant, error: participantError } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', user.id);

      if (participantError) {
        console.error('Error checking existing participants:', participantError);
      }

      if (existingParticipant && existingParticipant.length > 0) {
        for (const participant of existingParticipant) {
          const { data: otherParticipant, error: otherError } = await supabase
            .from('conversation_participants')
            .select('user_id')
            .eq('conversation_id', participant.conversation_id)
            .eq('user_id', profile.id)
            .maybeSingle();

          if (otherError) {
            console.error('Error checking other participant:', otherError);
            continue;
          }

          if (otherParticipant) {
            // Conversation exists, select it
            const existingConv = conversations.find(c => c.id === participant.conversation_id);
            if (existingConv) {
              const updatedConv = { ...existingConv, other_user: profile };
              setSelectedConversation(updatedConv);
              loadMessages(participant.conversation_id);
              setShowCreateDialog(false);
              setSearchQuery('');
              setUserSearchResults([]);
              return;
            }
          }
        }
      }

      // Check if conversation already exists in pending conversations
      const pendingKey = `${user.id}_${profile.id}`;
      const pending = Array.from(pendingConversations.values()).find(conv => 
        conv.other_user && conv.other_user.id === profile.id
      );
      
      if (pending) {
        setSelectedConversation(pending);
        setShowCreateDialog(false);
        setSearchQuery('');
        setUserSearchResults([]);
        return;
      }

      // Create new conversation locally
      const localConversationId = `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const newConversation = {
        id: localConversationId,
        is_group: false,
        name: null,
        archived: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        other_user: profile
      };

      // Add to pending conversations
      setPendingConversations(prev => new Map(prev.set(pendingKey, newConversation)));
      
      // Select the new conversation
      setSelectedConversation(newConversation);
      
      // Close dialog
      setShowCreateDialog(false);
      setSearchQuery('');
      setUserSearchResults([]);
    } catch (error) {
      console.error('Error starting conversation:', error);
      alert('Failed to start conversation. Please try again.');
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <Lock className="w-12 h-12 mx-auto mb-4 text-blue-600 animate-pulse" />
          <p className="text-gray-600">Loading secure messenger...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                <User className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="font-semibold text-sm">{currentProfile?.username || 'User'}</p>
                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <Lock className="w-3 h-3" />
                  <span>Encrypted</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => {
                  setShowArchived(!showArchived);
                  if (!showArchived) loadArchivedConversations();
                }}
                title={showArchived ? "Show Active Chats" : "Show Archived Chats"}
              >
                {showArchived ? <ArrowLeft className="w-5 h-5" /> : <Archive className="w-5 h-5" />}
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowBackupDialog(true)}
                title="Backup Messages"
              >
                <Download className="w-5 h-5" />
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowRestoreDialog(true)}
                title="Restore Messages"
              >
                <Archive className="w-5 h-5" />
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={async () => {
                  const integrity = await KeyManagementService.checkBackupIntegrity();
                  setBackupIntegrity(integrity);
                  setShowKeyManagementDialog(true);
                }}
                title="Key Management"
              >
                <Lock className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={signOut}>
                <LogOut className="w-5 h-5" />
              </Button>
            </div>
          </div>

          {/* Create Conversation Button */}
          {!showArchived && (
            <div className="mb-3">
              <Button 
                onClick={() => setShowCreateDialog(true)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                Create Conversation
              </Button>
            </div>
          )}

          {/* Conversation Search */}
          <div className="mb-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder={showArchived ? "Search archived conversations..." : "Search conversations..."}
                value={conversationSearchQuery}
                onChange={(e) => setConversationSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            {conversationSearchQuery && (
              <div className="mt-2 text-xs text-gray-500">
                Found {showArchived ? filteredArchivedConversations.length : filteredConversations.length} result(s)
              </div>
            )}
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-3 bg-gray-50 border-b">
            <p className="text-xs font-medium text-gray-600">
              {showArchived 
                ? `Archived (${filteredArchivedConversations.length}${conversationSearchQuery ? ` of ${archivedConversations.length}` : ''})` 
                : `Active Chats (${filteredConversations.length}${conversationSearchQuery ? ` of ${conversations.length + pendingConversations.size}` : ''})`
              }
            </p>
          </div>

          {showArchived ? (
            /* Archived Conversations */
            filteredArchivedConversations.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <Archive className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                <p className="text-sm">
                  {conversationSearchQuery ? 'No matching archived conversations' : 'No archived conversations'}
                </p>
                {conversationSearchQuery && (
                  <p className="text-xs mt-1">Try adjusting your search</p>
                )}
              </div>
            ) : (
              filteredArchivedConversations.map((conv) => (
                <div key={conv.id} className="relative group">
                  <button
                    onClick={() => {
                      setSelectedConversation(conv);
                      loadMessages(conv.id);
                    }}
                    className="w-full p-4 hover:bg-gray-50 flex items-center gap-3 border-b border-gray-100"
                  >
                    <div className="w-12 h-12 rounded-full bg-gray-300 flex items-center justify-center">
                      <User className="w-6 h-6 text-gray-600" />
                    </div>
                    <div className="flex-1 text-left">
                      <p className="font-medium text-sm text-gray-600">
                        {conv.other_user?.username || 'Unknown'}
                      </p>
                      <p className="text-xs text-gray-400">Archived</p>
                    </div>
                    <Badge variant="secondary" className="text-xs">Archived</Badge>
                  </button>
                  <Button
                    onClick={() => unarchiveConversation(conv.id)}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity"
                    variant="ghost"
                    size="sm"
                  >
                    <Archive className="w-4 h-4" />
                  </Button>
                </div>
              ))
            )
          ) : (
            /* Active Conversations */
            filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <MessageCircle className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                <p className="text-sm">
                  {conversationSearchQuery ? 'No matching conversations' : 'No conversations yet'}
                </p>
                <p className="text-xs mt-1">
                  {conversationSearchQuery ? 'Try adjusting your search' : 'Start a conversation to begin messaging'}
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => (
                <div key={conv.id} className="relative group">
                  <button
                    onClick={() => {
                      setSelectedConversation(conv);
                      loadMessages(conv.id);
                    }}
                    className={`w-full p-4 hover:bg-gray-50 flex items-center gap-3 border-b border-gray-100 transition-colors ${
                      selectedConversation?.id === conv.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
                    }`}
                  >
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-400 to-blue-500 flex items-center justify-center">
                      <User className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1 text-left">
                      <p className="font-medium text-sm">
                        {conv.other_user?.username || 'Unknown'}
                      </p>
                      <p className="text-xs text-gray-500">Click to open</p>
                    </div>
                    {selectedConversation?.id === conv.id && (
                      <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                    )}
                  </button>
                  
                  {/* Action Buttons for Selected Conversation */}
                  {selectedConversation?.id === conv.id && (
                    <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex gap-1">
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowArchiveConfirm(conv.id);
                        }}
                        variant="ghost"
                        size="sm"
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Archive conversation"
                      >
                        <Archive className="w-4 h-4" />
                      </Button>
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowDeleteConfirm(conv.id);
                        }}
                        variant="ghost"
                        size="sm"
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-red-600 hover:text-red-700"
                        title="Delete conversation"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedConversation ? (
          <>
            <div className="bg-white border-b border-gray-200 p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-400 to-blue-500 flex items-center justify-center">
                  <User className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold">
                    {selectedConversation.other_user?.username || 'Chat'}
                  </p>
                  <div className="flex items-center gap-1 text-xs">
                    <div className="w-2 h-2 rounded-full bg-green-600"></div>
                    <span className="text-green-600">Active</span>
                    <span className="text-gray-400">•</span>
                    <span className="text-gray-500">Last seen recently</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" title="Video Call">
                    <Video className="w-5 h-5" />
                  </Button>
                  <Button variant="ghost" size="icon" title="Audio Call">
                    <Phone className="w-5 h-5" />
                  </Button>
                  <Button variant="ghost" size="icon" title="More Options">
                    <MoreVertical className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
              {messages.length === 0 ? (
                <div className="text-center text-gray-500 mt-8">
                  <Lock className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                  <p className="text-sm">No messages yet</p>
                  <p className="text-xs mt-1">Start a secure conversation</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isOwnMessage = msg.sender_id === user.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'} mb-4`}
                    >
                      <div className={`group relative ${isOwnMessage ? 'order-2' : 'order-1'}`}>
                        <div
                          className={`max-w-xs md:max-w-md px-4 py-3 rounded-2xl shadow-sm relative ${
                            isOwnMessage 
                              ? 'bg-blue-600 text-white ml-4' 
                              : 'bg-white border border-gray-200 mr-4'
                          }`}
                        >
                          {!isOwnMessage && (
                            <p className="text-xs font-medium mb-1 text-gray-600">
                              {msg.sender?.username || 'Unknown'}
                            </p>
                          )}
                          <p className="text-sm whitespace-pre-wrap">{msg.decrypted_content || '[Encrypted]'}</p>
                          
                          {/* Message Reactions */}
                          {messageReactions.get(msg.id) && messageReactions.get(msg.id)!.size > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {Array.from(messageReactions.get(msg.id)!.entries()).map(([userId, reaction]) => (
                                <span 
                                  key={userId}
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs ${
                                    isOwnMessage 
                                      ? 'bg-blue-700 text-blue-100' 
                                      : 'bg-gray-100 text-gray-600'
                                  }`}
                                >
                                  {reaction}
                                </span>
                              ))}
                            </div>
                          )}
                          
                          {/* Message Actions */}
                          <div className={`absolute top-1 ${isOwnMessage ? 'left-0' : 'right-0'} opacity-0 group-hover:opacity-100 transition-opacity`}>
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0 rounded-full"
                                onClick={() => setShowMessageActions(showMessageActions === msg.id ? null : msg.id)}
                              >
                                <Smile className="w-3 h-3" />
                              </Button>
                              <Button size="sm" variant="ghost" className="h-6 w-6 p-0 rounded-full">
                                <Reply className="w-3 h-3" />
                              </Button>
                              <Button size="sm" variant="ghost" className="h-6 w-6 p-0 rounded-full">
                                <Share className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>

                          {/* Message Actions Panel */}
                          {showMessageActions === msg.id && (
                            <div className={`message-actions-panel absolute top-8 ${isOwnMessage ? 'left-0' : 'right-0'} bg-white border border-gray-200 rounded-lg shadow-lg p-2 z-10 min-w-32`}>
                              <div className="grid grid-cols-3 gap-1">
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="h-8 p-1"
                                  onClick={() => {
                                    addReaction(msg.id, '❤️');
                                    setShowMessageActions(null);
                                  }}
                                >
                                  <Heart className="w-3 h-3 text-red-500" />
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="h-8 p-1"
                                  onClick={() => {
                                    addReaction(msg.id, '👍');
                                    setShowMessageActions(null);
                                  }}
                                >
                                  <ThumbsUp className="w-3 h-3 text-blue-500" />
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="h-8 p-1"
                                  onClick={() => {
                                    addReaction(msg.id, '👎');
                                    setShowMessageActions(null);
                                  }}
                                >
                                  <ThumbsDown className="w-3 h-3 text-gray-500" />
                                </Button>
                              </div>
                              <div className="mt-1 pt-1 border-t border-gray-100 space-y-1">
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="w-full justify-start h-7 text-xs"
                                  onClick={() => {
                                    copyMessageContent(msg.decrypted_content || msg.encrypted_content);
                                    setShowMessageActions(null);
                                  }}
                                >
                                  <Copy className="w-3 h-3 mr-1" />
                                  Copy
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="w-full justify-start h-7 text-xs"
                                  onClick={() => {
                                    replyToMessage(msg);
                                    setShowMessageActions(null);
                                  }}
                                >
                                  <Reply className="w-3 h-3 mr-1" />
                                  Reply
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Message Status and Time */}
                        <div className={`flex items-center gap-1 mt-1 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
                          <span className={`text-xs ${isOwnMessage ? 'text-gray-400' : 'text-gray-500'}`}>
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isOwnMessage && (
                            <div className="flex items-center gap-1">
                              <div className="w-4 h-4 flex items-center justify-center">
                                <svg viewBox="0 0 16 16" className="w-3 h-3 fill-current text-gray-400">
                                  <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                                </svg>
                                <svg viewBox="0 0 16 16" className="w-3 h-3 fill-current text-gray-400 ml-[-8px]">
                                  <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                                </svg>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="bg-white border-t border-gray-200 p-4">
              <div className="flex items-end gap-2">
                <Button variant="ghost" size="icon" title="Attach File" className="mb-1">
                  <Paperclip className="w-5 h-5" />
                </Button>
                <div className="flex-1 relative">
                  <textarea
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    className="w-full min-h-[40px] max-h-32 px-3 py-2 border border-gray-300 rounded-full resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={loading}
                    rows={1}
                  />
                </div>
                <Button 
                  onClick={sendMessage} 
                  disabled={loading || !newMessage.trim()}
                  size="icon"
                  className="bg-blue-600 hover:bg-blue-700 text-white mb-1"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                <div className="flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>End-to-end encrypted</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>Press Enter to send</span>
                  <span>•</span>
                  <span>Shift + Enter for new line</span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center text-gray-500 max-w-md">
              <MessageCircle className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <p className="text-lg font-medium">Select a conversation</p>
              <p className="text-sm mt-1 mb-6">Choose a chat from the sidebar to start messaging</p>
              {!showArchived && (
                <Button 
                  onClick={() => setShowCreateDialog(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Start New Conversation
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create Conversation Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Conversation</DialogTitle>
            <DialogDescription>
              Search for a user to start a new encrypted conversation.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Input
                placeholder="Search by username..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  searchUsers(e.target.value);
                }}
                className="w-full"
              />
            </div>
            
            {searchingUser && (
              <div className="text-center text-sm text-gray-500">
                Searching users...
              </div>
            )}

            {userSearchResults.length > 0 && (
              <div className="max-h-60 overflow-y-auto space-y-2">
                {userSearchResults.map((profile) => (
                  <div
                    key={profile.id}
                    className="flex items-center gap-3 p-3 hover:bg-gray-50 rounded-lg cursor-pointer border"
                    onClick={() => startConversation(profile)}
                  >
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-400 to-blue-500 flex items-center justify-center">
                      <User className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{profile.username}</p>
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Lock className="w-3 h-3" />
                        <span>End-to-end encrypted</span>
                      </div>
                    </div>
                    <Button size="sm" variant="outline">
                      Chat
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {searchQuery && !searchingUser && userSearchResults.length === 0 && (
              <div className="text-center text-sm text-gray-500 py-4">
                No users found matching "{searchQuery}"
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowCreateDialog(false);
              setSearchQuery('');
              setUserSearchResults([]);
            }}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialogs */}
      <Dialog open={!!showArchiveConfirm} onOpenChange={() => setShowArchiveConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive Conversation</DialogTitle>
            <DialogDescription>
              Are you sure you want to archive this conversation? You can find it in the archived section later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowArchiveConfirm(null)}>
              Cancel
            </Button>
            <Button 
              onClick={() => showArchiveConfirm && archiveConversation(showArchiveConfirm)}
            >
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!showDeleteConfirm} onOpenChange={() => setShowDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Conversation</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this conversation? This action cannot be undone and all messages will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={() => showDeleteConfirm && deleteConversation(showDeleteConfirm)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Backup Dialog */}
      <Dialog open={showBackupDialog} onOpenChange={setShowBackupDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Backup Messages</DialogTitle>
            <DialogDescription>
              Create an encrypted backup of your local messages. You'll need to remember your PIN to restore.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Enter PIN (4-8 digits)</label>
              <Input
                type="password"
                placeholder="Enter backup PIN"
                value={backupPin}
                onChange={(e) => setBackupPin(e.target.value)}
                maxLength={8}
              />
            </div>
            <div className="text-xs text-gray-500">
              Storage usage: {LocalMessagingService.getStorageInfo().estimatedSize}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowBackupDialog(false);
              setBackupPin('');
            }}>
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                console.log('💾 Backup button clicked');
                  if (!backupPin || backupPin.length < 4) {
                    toast.error('PIN must be at least 4 characters');
                    return;
                  }
                
                setBackupInProgress(true);
                console.log('🔄 Starting backup process...');
                
                try {
                  // Use the enhanced cloud backup system that includes keys
                  const result = await KeyManagementService.createCompleteBackup(backupPin, true);
                  console.log('📋 Backup result:', result);
                  
                  if (result.success) {
                    const successMessage = result.message || `Backup created successfully! (${result.backupId ? 'ID: ' + result.backupId : 'No ID'})`;
                    toast.success(`${successMessage}\n\nYour encryption keys and messages are now securely backed up to the cloud.`);
                    setShowBackupDialog(false);
                    setBackupPin('');
                    
                    // Refresh backup integrity status
                    console.log('🔄 Refreshing backup integrity status...');
                    const integrity = await KeyManagementService.checkBackupIntegrity();
                    setBackupIntegrity(integrity);
                    console.log('✅ Backup integrity refreshed:', integrity);
                  } else {
                    toast.error(`Backup failed: ${result.message}`);
                    console.error('❌ Backup failed:', result.message);
                  }
                } catch (err) {
                  const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
                  console.error('❌ Backup error:', err);
                  toast.error(`Backup failed: ${errorMessage}`);
                } finally {
                  setBackupInProgress(false);
                  console.log('🏁 Backup process completed');
                }
              }}
              disabled={backupInProgress}
            >
              {backupInProgress ? 'Creating Backup...' : 'Create Backup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Restore Dialog */}
      <Dialog open={showRestoreDialog} onOpenChange={setShowRestoreDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore Messages</DialogTitle>
            <DialogDescription>
              Restore messages from an encrypted backup. You'll need the correct PIN to restore.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Enter Backup PIN</label>
              <Input
                type="password"
                placeholder="Enter backup PIN"
                value={restorePin}
                onChange={(e) => setRestorePin(e.target.value)}
                maxLength={8}
              />
            </div>
            <div className="text-xs text-gray-500">
              {backupAvailable.hasBackup 
                ? `Backup available (${backupAvailable.hasCloudBackup ? 'cloud + ' : ''}${backupAvailable.hasLocalBackup ? 'local' : ''})` 
                : 'No backup found on this device'
              }
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowRestoreDialog(false);
              setRestorePin('');
            }}>
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                console.log('📁 Restore button clicked');
                if (!restorePin) {
                  toast.error('Please enter your backup PIN');
                  return;
                }
                
                console.log('🔄 Starting restore process...');
                setBackupInProgress(true);
                toast.loading('Restoring from backup...', { id: 'restore' });
                
                try {
                  // Use the enhanced restore system
                  const result = await KeyManagementService.restoreFromBackup(restorePin);
                  console.log('📋 Restore result:', result);
                  
                  if (!result.success) {
                    toast.error(`Restore failed: ${result.message || 'Unknown error'}`, { id: 'restore' });
                    console.error('❌ Restore failed:', result.message);
                    return;
                  }
                  
                  const restoredItems = [];
                  if (result.restoredKeys) restoredItems.push('Encryption keys');
                  if (result.restoredMessages) restoredItems.push('Messages');
                  
                  toast.success(`Successfully restored: ${restoredItems.join(', ')}`, { id: 'restore' });
                  
                  setShowRestoreDialog(false);
                  setRestorePin('');
                  
                  // If restoring from recovery dialog, create profile and reload
                  if (restoringFromRecovery) {
                    try {
                      toast.loading('Creating your profile...', { id: 'profile-creation' });
                      await createUserProfile(false);
                      toast.success('Welcome back! Your account is ready.', { id: 'profile-creation' });
                      setRestoringFromRecovery(false);
                      window.location.reload();
                    } catch (profileError) {
                      console.error('❌ Profile creation failed:', profileError);
                      toast.error('Data restored but profile creation failed. Please refresh the page.', { id: 'profile-creation' });
                    }
                  } else {
                    // Reload conversations and current messages for normal restore
                    console.log('🔄 Reloading conversations and messages...');
                    await loadConversations();
                    if (selectedConversation) {
                      await loadMessages(selectedConversation.id);
                    }
                    
                    // Update key management status
                    const integrity = await KeyManagementService.checkBackupIntegrity();
                    setBackupIntegrity(integrity);
                    console.log('✅ Key management status updated:', integrity);
                  }
                } catch (err) {
                  const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
                  console.error('❌ Restore error:', err);
                  toast.error(`Restore failed: ${errorMessage}`, { id: 'restore' });
                } finally {
                  setBackupInProgress(false);
                  console.log('🏁 Restore process completed');
                }
              }}
              disabled={backupInProgress || !backupAvailable.hasBackup}
            >
              {backupInProgress ? 'Restoring...' : 'Restore Backup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Key Management Dialog */}
      <Dialog open={showKeyManagementDialog} onOpenChange={setShowKeyManagementDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Key Management</DialogTitle>
            <DialogDescription>
              Manage your encryption keys and recovery options. Keys are essential for accessing your messages.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            {/* Backup Status */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-medium mb-2">Backup Status</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${backupIntegrity.hasKeys ? 'bg-green-500' : 'bg-red-500'}`}></div>
                  <span>Keys: {backupIntegrity.hasKeys ? 'Available' : 'Missing'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${backupIntegrity.hasCompleteBackup ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                  <span>Complete Backup: {backupIntegrity.hasCompleteBackup ? 'Available' : 'None'}</span>
                  {backupIntegrity.backupAge && <span className="text-gray-500">({backupIntegrity.backupAge})</span>}
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${backupIntegrity.hasSimpleBackup ? 'bg-yellow-500' : 'bg-gray-400'}`}></div>
                  <span>Messages Backup: {backupIntegrity.hasSimpleBackup ? 'Available' : 'None'}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium">Create Complete Backup</div>
                  <div className="text-sm text-gray-500">Backup keys + messages with PIN protection</div>
                </div>
                <Button 
                  size="sm"
                  onClick={() => {
                    setShowKeyManagementDialog(false);
                    setShowBackupDialog(true);
                  }}
                >
                  Create
                </Button>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium">Restore from Backup</div>
                  <div className="text-sm text-gray-500">Restore keys and messages</div>
                </div>
                <Button 
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setShowKeyManagementDialog(false);
                    setShowRestoreDialog(true);
                  }}
                  disabled={!backupIntegrity.hasCompleteBackup && !backupIntegrity.hasSimpleBackup}
                >
                  Restore
                </Button>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium">Export Keys (Manual)</div>
                  <div className="text-sm text-gray-500">Export keys for external backup (not encrypted)</div>
                </div>
                <Button 
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      const keyBackup = await KeyManagementService.exportKeysManually();
                      const blob = new Blob([keyBackup], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `messenger-keys-${new Date().toISOString().split('T')[0]}.txt`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      alert('Keys exported successfully! Keep this file secure.');
                    } catch (err) {
                      alert('Export failed. Make sure you have keys to export.');
                    }
                  }}
                  disabled={!backupIntegrity.hasKeys}
                >
                  Export
                </Button>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium">Import Keys (Manual)</div>
                  <div className="text-sm text-gray-500">Import keys from exported backup</div>
                </div>
                <Button 
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = '.txt';
                    input.onchange = async (e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) {
                        try {
                          const text = await file.text();
                          const success = KeyManagementService.importKeysManual(text);
                          if (success) {
                            alert('Keys imported successfully! Please restart the app.');
                            window.location.reload();
                          } else {
                            alert('Failed to import keys. Check the file format.');
                          }
                        } catch (err) {
                          alert('Error reading file. Please try again.');
                        }
                      }
                    };
                    input.click();
                  }}
                >
                  Import
                </Button>
              </div>

              <div className="flex items-center justify-between p-3 border-2 border-red-200 rounded-lg">
                <div>
                  <div className="font-medium text-red-700">Generate New Keys</div>
                  <div className="text-sm text-red-600">⚠️ WARNING: This will delete ALL existing messages</div>
                </div>
                <Button 
                  size="sm"
                  variant="destructive"
                  onClick={async () => {
                    console.log('🔄 Generate New Keys button clicked');
                    
                    // Show custom confirmation dialog
                    setConfirmDialogConfig({
                      title: 'Generate New Keys',
                      message: '⚠️ WARNING: This will permanently delete ALL your messages and generate new encryption keys. This action cannot be undone. Continue?',
                      onConfirm: async () => {
                        console.log('🚀 User confirmed key generation...');
                        setKeyManagementInProgress(true);
                        toast.loading('Generating new encryption keys...', { id: 'key-generation-management' });
                        
                        try {
                          const result = await KeyManagementService.generateNewDeviceKeys();
                          console.log('📋 Key generation result:', result);
                          setKeyManagementInProgress(false);
                          
                          if (result.success) {
                            toast.success('New keys generated successfully! Reloading...', { id: 'key-generation-management' });
                            window.location.reload();
                          } else {
                            toast.error(`Key generation failed: ${result.message || 'Unknown error occurred'}`, { id: 'key-generation-management' });
                            console.error('❌ Key generation failed:', result.message);
                          }
                        } catch (error) {
                          setKeyManagementInProgress(false);
                          console.error('❌ Key generation error:', error);
                          toast.error(`Key generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`, { id: 'key-generation-management' });
                        }
                      }
                    });
                    setShowConfirmDialog(true);
                  }}
                  disabled={keyManagementInProgress}
                >
                  {keyManagementInProgress ? 'Generating...' : 'Generate New'}
                </Button>
              </div>
            </div>

            <div className="text-xs text-gray-500 bg-blue-50 p-3 rounded">
              <strong>💡 Recommendation:</strong> Create a complete backup after setting up your messenger, and store the exported key file securely. This ensures you can recover your messages even if you lose access to this device.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowKeyManagementDialog(false);
              setKeyManagementPin('');
            }}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Key Recovery Dialog - Shown when keys are missing */}
      <Dialog open={showKeyRecoveryDialog} onOpenChange={setShowKeyRecoveryDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-orange-500" />
              Encryption Keys Required
            </DialogTitle>
            <DialogDescription>
              Your encryption keys are missing or corrupted. This could happen if you cleared your browser data or are using a new device. Choose how to recover:
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-orange-50 border border-orange-200 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                <span className="font-medium text-orange-800">Available Recovery Options:</span>
              </div>
              <div className="space-y-2 text-sm text-orange-700">
                <div>• <strong>Restore from Backup:</strong> Use your PIN to decrypt and restore from cloud backup</div>
                <div>• <strong>Generate New Keys:</strong> Start fresh (⚠️ will delete all existing messages)</div>
              </div>
            </div>
            
            {backupIntegrity.cloudBackups && backupIntegrity.cloudBackups > 0 && (
              <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                <div className="text-sm text-green-800">
                  ✓ Found {backupIntegrity.cloudBackups} cloud backup(s) available
                </div>
              </div>
            )}
            
            {backupAvailable.hasLocalBackup && (
              <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
                <div className="text-sm text-blue-800">
                  ✓ Found local backup on this device
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <div className="flex gap-2 w-full">
              <Button 
                variant="default"
                className="flex-1"
                onClick={() => {
                  setRestoringFromRecovery(true);
                  setShowKeyRecoveryDialog(false);
                  setShowRestoreDialog(true);
                }}
                disabled={!backupIntegrity.cloudBackups && !backupAvailable.hasLocalBackup}
              >
                <Download className="w-4 h-4 mr-2" />
                Restore from Backup
              </Button>
            </div>
            
            <div className="flex gap-2 w-full">
              <Button 
                variant="destructive"
                className="flex-1"
                onClick={async () => {
                  console.log('⚠️ Generate new keys from recovery dialog clicked');
                  
                  setKeyRecoveryInProgress(true);
                  toast.loading('Generating new encryption keys...', { id: 'key-generation' });
                  
                  try {
                    const result = await KeyManagementService.generateNewDeviceKeys();
                    console.log('📋 Key generation result:', result);
                    
                    if (result.success) {
                      toast.success('New keys generated successfully! Creating your profile...', { id: 'key-generation' });
                      
                      // Create profile after key generation
                      try {
                        await createUserProfile(true);
                        toast.success('Account setup complete! Welcome to Secure Messenger.');
                        setShowKeyRecoveryDialog(false);
                        window.location.reload();
                      } catch (profileError) {
                        console.error('❌ Profile creation failed:', profileError);
                        toast.error('Keys generated but profile creation failed. Please refresh the page.');
                      }
                    } else {
                      toast.error(`Failed to generate keys: ${result.message}`, { id: 'key-generation' });
                    }
                  } catch (error) {
                    console.error('❌ Key generation error:', error);
                    toast.error(`Key generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`, { id: 'key-generation' });
                  } finally {
                    setKeyRecoveryInProgress(false);
                  }
                }}
                disabled={keyRecoveryInProgress}
              >
                {keyRecoveryInProgress ? 'Generating New Keys...' : 'Generate New Keys (Delete All Data)'}
              </Button>
            </div>
            
            <div className="text-xs text-gray-500 text-center bg-gray-50 p-2 rounded">
              🔒 Your messages are encrypted. Without keys or a backup, they cannot be recovered.
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Toast Notifications */}
      <Toaster position="top-right" richColors />
      
      {/* Custom Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmDialogConfig?.title || 'Confirm Action'}</DialogTitle>
            <DialogDescription>
              {confirmDialogConfig?.message || 'Are you sure you want to proceed?'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowConfirmDialog(false);
                setConfirmDialogConfig(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={async () => {
                if (confirmDialogConfig?.onConfirm) {
                  await confirmDialogConfig.onConfirm();
                }
                setShowConfirmDialog(false);
                setConfirmDialogConfig(null);
              }}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
