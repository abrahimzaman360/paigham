// Core application types
export interface User {
  id: string;
  email: string;
  username: string;
  avatar_url?: string;
  public_key: string;
  last_seen: string;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  public_key: string;
  last_seen: string;
}

// Message types
export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  encrypted_content: string;
  message_type: 'text' | 'file' | 'image' | 'system';
  sent_at: string;
  delivered_at?: string;
  read_at?: string;
  reply_to_id?: string;
  forwarded_from_id?: string;
  is_edited: boolean;
  edited_at?: string;
  is_deleted: boolean;
  deleted_at?: string;
  reactions?: MessageReaction[];
  attachments?: MessageAttachment[];
}

export interface MessageReaction {
  id: string;
  message_id: string;
  user_id: string;
  reaction_type: string;
  created_at: string;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url: string;
  encrypted_key: string;
  created_at: string;
}

// Conversation types
export interface Conversation {
  id: string;
  participant_1_id: string;
  participant_2_id: string;
  last_message_id?: string;
  last_message_at?: string;
  is_archived: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  // Computed fields
  other_participant?: User;
  last_message?: Message;
  unread_count?: number;
}

// Search and filter types
export interface SearchFilters {
  query?: string;
  message_type?: Message['message_type'];
  date_from?: string;
  date_to?: string;
  participant_id?: string;
}

export interface PaginationOptions {
  page: number;
  limit: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

// UI State types
export interface LoadingState {
  loading: boolean;
  error?: string;
  success?: string;
}

export interface AppState {
  isOnline: boolean;
  lastSyncAt?: string;
  hasPendingChanges: boolean;
}

// Authentication types
export interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// Form types
export interface LoginFormData {
  email: string;
  password: string;
}

export interface SignupFormData {
  email: string;
  password: string;
  confirmPassword: string;
  username: string;
}

export interface MessageFormData {
  content: string;
  attachments?: File[];
  replyToId?: string;
}

// Error handling types
export interface AppError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

// Utility types
export type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequireField<T, K extends keyof T> = T & Required<Pick<T, K>>;

// Component props types
export interface BaseComponentProps {
  className?: string;
  children?: React.ReactNode;
}

export interface WithClassName {
  className?: string;
}

export interface WithChildren {
  children?: React.ReactNode;
}

// Event types
export interface ChatEvent {
  type: 'message_sent' | 'message_received' | 'conversation_updated' | 'user_status_changed';
  data: any;
  timestamp: string;
}

// Theme and styling types
export interface ThemeConfig {
  isDark: boolean;
  primaryColor: string;
  fontSize: 'small' | 'medium' | 'large';
  compactMode: boolean;
}

// Export utility types
export type { User as SupabaseUser } from '@supabase/supabase-js';
