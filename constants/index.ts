// App-wide constants and configurations

// App metadata
export const APP_NAME = 'Paigham';
export const APP_VERSION = '1.0.0';
export const APP_DESCRIPTION = 'Secure end-to-end encrypted messaging';

// API endpoints
export const API_ENDPOINTS = {
  MESSAGES: '/api/messages',
  CONVERSATIONS: '/api/conversations',
  USERS: '/api/users',
  UPLOAD: '/api/upload',
} as const;

// Message configurations
export const MESSAGE_CONFIG = {
  MAX_CONTENT_LENGTH: 4000,
  MAX_ATTACHMENTS: 5,
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  SUPPORTED_FILE_TYPES: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  REACTION_TYPES: [
    'like',
    'love',
    'laugh',
    'wow',
    'sad',
    'angry',
  ],
} as const;

// UI configurations
export const UI_CONFIG = {
  MESSAGES_PER_PAGE: 50,
  CONVERSATIONS_PER_PAGE: 20,
  SEARCH_DEBOUNCE_MS: 300,
  AUTO_SAVE_INTERVAL: 5000,
  TOAST_DURATION: 4000,
  ANIMATION_DURATION: 200,
  SCROLL_THRESHOLD: 100,
  VIRTUALIZATION_ITEM_HEIGHT: 60,
  MAX_MESSAGES_BEFORE_COLLAPSE: 100,
} as const;

// Encryption configurations
export const ENCRYPTION_CONFIG = {
  ALGORITHM: 'AES-GCM',
  KEY_LENGTH: 256,
  IV_LENGTH: 12,
  SALT_LENGTH: 32,
  ITERATIONS: 100000,
  MAX_KEY_AGE: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
} as const;

// Database configurations
export const DB_CONFIG = {
  TABLES: {
    USERS: 'profiles',
    MESSAGES: 'messages',
    CONVERSATIONS: 'conversations',
    REACTIONS: 'message_reactions',
    ATTACHMENTS: 'message_attachments',
    KEYS: 'user_keys',
  } as const,
} as const;

// Validation constraints
export const VALIDATION = {
  USERNAME: {
    MIN_LENGTH: 3,
    MAX_LENGTH: 30,
    PATTERN: /^[a-zA-Z0-9_]+$/,
  },
  PASSWORD: {
    MIN_LENGTH: 8,
    MAX_LENGTH: 128,
    REQUIRE_UPPERCASE: true,
    REQUIRE_LOWERCASE: true,
    REQUIRE_NUMBERS: true,
    REQUIRE_SYMBOLS: true,
  },
  EMAIL: {
    PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
} as const;

// Status configurations
export const STATUS = {
  USER: {
    ONLINE: 'online',
    AWAY: 'away',
    BUSY: 'busy',
    OFFLINE: 'offline',
  },
  MESSAGE: {
    SENDING: 'sending',
    SENT: 'sent',
    DELIVERED: 'delivered',
    READ: 'read',
    FAILED: 'failed',
  },
} as const;

// Theme and styling constants
export const THEME = {
  COLORS: {
    PRIMARY: 'hsl(222.2 84% 4.9%)',
    PRIMARY_FOREGROUND: 'hsl(210 40% 98%)',
    SECONDARY: 'hsl(210 40% 96%)',
    SECONDARY_FOREGROUND: 'hsl(222.2 84% 4.9%)',
    ACCENT: 'hsl(210 40% 96%)',
    ACCENT_FOREGROUND: 'hsl(222.2 84% 4.9%)',
    DESTRUCTIVE: 'hsl(0 84.2% 60.2%)',
    DESTRUCTIVE_FOREGROUND: 'hsl(210 40% 98%)',
    BORDER: 'hsl(214.3 31.8% 91.4%)',
    INPUT: 'hsl(214.3 31.8% 91.4%)',
    RING: 'hsl(222.2 84% 4.9%)',
    BACKGROUND: 'hsl(0 0% 100%)',
    FOREGROUND: 'hsl(222.2 84% 4.9%)',
  },
  BREAKPOINTS: {
    SM: '640px',
    MD: '768px',
    LG: '1024px',
    XL: '1280px',
    '2XL': '1536px',
  },
} as const;

// Error messages
export const ERROR_MESSAGES = {
  NETWORK: 'Network connection failed. Please check your internet connection.',
  AUTHENTICATION: 'Authentication failed. Please sign in again.',
  AUTHORIZATION: 'You do not have permission to perform this action.',
  VALIDATION: 'Please check your input and try again.',
  SERVER: 'Server error occurred. Please try again later.',
  UNKNOWN: 'An unexpected error occurred. Please try again.',
  MESSAGE_TOO_LONG: 'Message is too long. Maximum length is 4000 characters.',
  FILE_TOO_LARGE: 'File size exceeds the maximum limit of 10MB.',
  INVALID_FILE_TYPE: 'File type is not supported.',
  ENCRYPTION_FAILED: 'Failed to encrypt message. Please try again.',
  DECRYPTION_FAILED: 'Failed to decrypt message. Please try again.',
  KEY_EXPIRED: 'Your encryption key has expired. Please refresh your session.',
} as const;

// Success messages
export const SUCCESS_MESSAGES = {
  MESSAGE_SENT: 'Message sent successfully.',
  CONVERSATION_CREATED: 'Conversation created successfully.',
  PROFILE_UPDATED: 'Profile updated successfully.',
  KEY_GENERATED: 'Encryption key generated successfully.',
  BACKUP_CREATED: 'Backup created successfully.',
  DATA_RESTORED: 'Data restored successfully.',
} as const;

// Keyboard shortcuts
export const KEYBOARD_SHORTCUTS = {
  SEND_MESSAGE: 'Enter',
  NEW_LINE: 'Shift + Enter',
  SEARCH: 'Ctrl + K',
  SIGN_OUT: 'Ctrl + Shift + Q',
  TOGGLE_SIDEBAR: 'Ctrl + B',
  GO_TO_CONVERSATION: 'Ctrl + G',
} as const;

// Storage keys
export const STORAGE_KEYS = {
  USER_PREFERENCES: 'paigham:preferences',
  ENCRYPTION_KEY: 'paigham:encryption_key',
  LAST_SYNC: 'paigham:last_sync',
  CACHE_CONVERSATIONS: 'paigham:conversations_cache',
  CACHE_MESSAGES: 'paigham:messages_cache',
} as const;

// Feature flags
export const FEATURE_FLAGS = {
  VOICE_MESSAGES: false,
  VIDEO_CALLS: false,
  GROUPS: false,
  THEME_CUSTOMIZATION: true,
  BACKUP_RESTORE: true,
  EXPORT_DATA: true,
  TWO_FACTOR_AUTH: false,
  MESSAGE_SEARCH: true,
  EMOJI_PICKER: true,
  MESSAGE_REACTIONS: true,
} as const;

// Export all constants as a single object for easier importing
export const CONSTANTS = {
  APP_NAME,
  APP_VERSION,
  APP_DESCRIPTION,
  API_ENDPOINTS,
  MESSAGE_CONFIG,
  UI_CONFIG,
  ENCRYPTION_CONFIG,
  DB_CONFIG,
  VALIDATION,
  STATUS,
  THEME,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES,
  KEYBOARD_SHORTCUTS,
  STORAGE_KEYS,
  FEATURE_FLAGS,
} as const;
