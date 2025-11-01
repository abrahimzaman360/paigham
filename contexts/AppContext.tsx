'use client';

import React, { createContext, useContext, useReducer, useEffect, useCallback, memo } from 'react';
import { useAuth } from '@/contexts';
import type { 
  Message, 
  Conversation, 
  User, 
  LoadingState, 
  AppState,
  AppError 
} from '@/types';
import { STORAGE_KEYS, UI_CONFIG } from '@/constants';
import { getFromStorage, setToStorage } from '@/utils';

// App State Types
interface AppContextState {
  // User and Authentication
  user: User | null;
  
  // Chat State
  selectedConversationId: string | null;
  conversations: Conversation[];
  messages: Record<string, Message[]>; // conversationId -> messages
  typingUsers: Record<string, string[]>; // conversationId -> userIds
  
  // UI State
  sidebarOpen: boolean;
  searchQuery: string;
  activeModal: string | null;
  theme: 'light' | 'dark' | 'system';
  compactMode: boolean;
  
  // Loading States
  loading: Record<string, boolean>;
  
  // Error States
  errors: Record<string, string | null>;
  
  // Notifications
  notifications: {
    unreadCount: number;
    soundEnabled: boolean;
  };
  
  // Media State
  recordingState: {
    isRecording: boolean;
    duration: number;
    audioBlob: Blob | null;
  };
  
  // Performance State
  performance: {
    messageCount: number;
    lastSyncTime: string | null;
    cacheSize: number;
  };
}

// Action Types
type AppAction = 
  // User Actions
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'UPDATE_USER'; payload: Partial<User> }
  
  // Conversation Actions
  | { type: 'SET_CONVERSATIONS'; payload: Conversation[] }
  | { type: 'ADD_CONVERSATION'; payload: Conversation }
  | { type: 'UPDATE_CONVERSATION'; payload: { id: string; updates: Partial<Conversation> } }
  | { type: 'REMOVE_CONVERSATION'; payload: string }
  | { type: 'SET_SELECTED_CONVERSATION'; payload: string | null }
  
  // Message Actions
  | { type: 'SET_MESSAGES'; payload: { conversationId: string; messages: Message[] } }
  | { type: 'ADD_MESSAGE'; payload: Message }
  | { type: 'UPDATE_MESSAGE'; payload: { id: string; updates: Partial<Message> } }
  | { type: 'REMOVE_MESSAGE'; payload: string }
  | { type: 'CLEAR_MESSAGES'; payload: string }
  
  // Typing Actions
  | { type: 'SET_TYPING_USERS'; payload: { conversationId: string; userIds: string[] } }
  | { type: 'ADD_TYPING_USER'; payload: { conversationId: string; userId: string } }
  | { type: 'REMOVE_TYPING_USER'; payload: { conversationId: string; userId: string } }
  
  // UI Actions
  | { type: 'SET_SIDEBAR_OPEN'; payload: boolean }
  | { type: 'SET_SEARCH_QUERY'; payload: string }
  | { type: 'SET_ACTIVE_MODAL'; payload: string | null }
  | { type: 'SET_THEME'; payload: 'light' | 'dark' | 'system' }
  | { type: 'SET_COMPACT_MODE'; payload: boolean }
  
  // Loading Actions
  | { type: 'SET_LOADING'; payload: { key: string; loading: boolean } }
  
  // Error Actions
  | { type: 'SET_ERROR'; payload: { key: string; error: string | null } }
  | { type: 'CLEAR_ERRORS' }
  
  // Notification Actions
  | { type: 'SET_UNREAD_COUNT'; payload: number }
  | { type: 'SET_SOUND_ENABLED'; payload: boolean }
  
  // Media Actions
  | { type: 'SET_RECORDING_STATE'; payload: Partial<AppContextState['recordingState']> }
  
  // Performance Actions
  | { type: 'SET_PERFORMANCE'; payload: Partial<AppContextState['performance']> }
  
  // Bulk Actions
  | { type: 'RESET_STATE' }
  | { type: 'HYDRATE_STATE'; payload: Partial<AppContextState> };

// Initial State
const initialState: AppContextState = {
  user: null,
  selectedConversationId: null,
  conversations: [],
  messages: {},
  typingUsers: {},
  sidebarOpen: true,
  searchQuery: '',
  activeModal: null,
  theme: 'system',
  compactMode: false,
  loading: {},
  errors: {},
  notifications: {
    unreadCount: 0,
    soundEnabled: true,
  },
  recordingState: {
    isRecording: false,
    duration: 0,
    audioBlob: null,
  },
  performance: {
    messageCount: 0,
    lastSyncTime: null,
    cacheSize: 0,
  },
};

// Reducer
function appReducer(state: AppContextState, action: AppAction): AppContextState {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, user: action.payload };
    
    case 'UPDATE_USER':
      return {
        ...state,
        user: state.user ? { ...state.user, ...action.payload } : null,
      };
    
    case 'SET_CONVERSATIONS':
      return { ...state, conversations: action.payload };
    
    case 'ADD_CONVERSATION':
      return {
        ...state,
        conversations: [action.payload, ...state.conversations],
      };
    
    case 'UPDATE_CONVERSATION':
      return {
        ...state,
        conversations: state.conversations.map(conv =>
          conv.id === action.payload.id
            ? { ...conv, ...action.payload.updates }
            : conv
        ),
      };
    
    case 'REMOVE_CONVERSATION':
      return {
        ...state,
        conversations: state.conversations.filter(conv => conv.id !== action.payload),
        messages: Object.fromEntries(
          Object.entries(state.messages).filter(([id]) => id !== action.payload)
        ),
      };
    
    case 'SET_SELECTED_CONVERSATION':
      return { ...state, selectedConversationId: action.payload };
    
    case 'SET_MESSAGES':
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.payload.conversationId]: action.payload.messages,
        },
      };
    
    case 'ADD_MESSAGE':
      const { conversationId } = action.payload;
      return {
        ...state,
        messages: {
          ...state.messages,
          [conversationId]: [
            action.payload,
            ...(state.messages[conversationId] || []),
          ],
        },
      };
    
    case 'UPDATE_MESSAGE':
      return {
        ...state,
        messages: Object.fromEntries(
          Object.entries(state.messages).map(([id, messages]) => [
            id,
            messages.map(msg =>
              msg.id === action.payload.id
                ? { ...msg, ...action.payload.updates }
                : msg
            ),
          ])
        ),
      };
    
    case 'REMOVE_MESSAGE':
      return {
        ...state,
        messages: Object.fromEntries(
          Object.entries(state.messages).map(([id, messages]) => [
            id,
            messages.filter(msg => msg.id !== action.payload),
          ])
        ),
      };
    
    case 'CLEAR_MESSAGES':
      const { [action.payload]: removed, ...remainingMessages } = state.messages;
      return {
        ...state,
        messages: remainingMessages,
      };
    
    case 'SET_TYPING_USERS':
      return {
        ...state,
        typingUsers: {
          ...state.typingUsers,
          [action.payload.conversationId]: action.payload.userIds,
        },
      };
    
    case 'ADD_TYPING_USER':
      return {
        ...state,
        typingUsers: {
          ...state.typingUsers,
          [action.payload.conversationId]: [
            ...(state.typingUsers[action.payload.conversationId] || []),
            action.payload.userId,
          ].filter((id, index, arr) => arr.indexOf(id) === index), // Remove duplicates
        },
      };
    
    case 'REMOVE_TYPING_USER':
      return {
        ...state,
        typingUsers: {
          ...state.typingUsers,
          [action.payload.conversationId]: (state.typingUsers[action.payload.conversationId] || []).filter(
            id => id !== action.payload.userId
          ),
        },
      };
    
    case 'SET_SIDEBAR_OPEN':
      return { ...state, sidebarOpen: action.payload };
    
    case 'SET_SEARCH_QUERY':
      return { ...state, searchQuery: action.payload };
    
    case 'SET_ACTIVE_MODAL':
      return { ...state, activeModal: action.payload };
    
    case 'SET_THEME':
      return { ...state, theme: action.payload };
    
    case 'SET_COMPACT_MODE':
      return { ...state, compactMode: action.payload };
    
    case 'SET_LOADING':
      return {
        ...state,
        loading: {
          ...state.loading,
          [action.payload.key]: action.payload.loading,
        },
      };
    
    case 'SET_ERROR':
      return {
        ...state,
        errors: {
          ...state.errors,
          [action.payload.key]: action.payload.error,
        },
      };
    
    case 'CLEAR_ERRORS':
      return { ...state, errors: {} };
    
    case 'SET_UNREAD_COUNT':
      return {
        ...state,
        notifications: {
          ...state.notifications,
          unreadCount: action.payload,
        },
      };
    
    case 'SET_SOUND_ENABLED':
      return {
        ...state,
        notifications: {
          ...state.notifications,
          soundEnabled: action.payload,
        },
      };
    
    case 'SET_RECORDING_STATE':
      return {
        ...state,
        recordingState: {
          ...state.recordingState,
          ...action.payload,
        },
      };
    
    case 'SET_PERFORMANCE':
      return {
        ...state,
        performance: {
          ...state.performance,
          ...action.payload,
        },
      };
    
    case 'RESET_STATE':
      return initialState;
    
    case 'HYDRATE_STATE':
      return { ...state, ...action.payload };
    
    default:
      return state;
  }
}

// Context
const AppContext = createContext<{
  state: AppContextState;
  dispatch: React.Dispatch<AppAction>;
  // Optimized actions
  actions: {
    // User actions
    setUser: (user: User | null) => void;
    updateUser: (updates: Partial<User>) => void;
    
    // Conversation actions
    selectConversation: (conversationId: string | null) => void;
    updateConversation: (id: string, updates: Partial<Conversation>) => void;
    removeConversation: (id: string) => void;
    
    // Message actions
    addMessage: (message: Message) => void;
    updateMessage: (id: string, updates: Partial<Message>) => void;
    removeMessage: (id: string) => void;
    
    // UI actions
    toggleSidebar: () => void;
    setSearchQuery: (query: string) => void;
    openModal: (modalId: string) => void;
    closeModal: () => void;
    setTheme: (theme: 'light' | 'dark' | 'system') => void;
    toggleCompactMode: () => void;
    
    // Loading actions
    setLoading: (key: string, loading: boolean) => void;
    
    // Error actions
    setError: (key: string, error: string | null) => void;
    clearErrors: () => void;
    
    // Utility actions
    reset: () => void;
  };
} | null>(null);

// Provider Component
export const AppProvider = memo<{ children: React.ReactNode }>(({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const { user } = useAuth();

  // Optimized action creators using useCallback
  const actions = {
    // User actions
    setUser: useCallback((user: User | null) => {
      dispatch({ type: 'SET_USER', payload: user });
    }, []),

    updateUser: useCallback((updates: Partial<User>) => {
      dispatch({ type: 'UPDATE_USER', payload: updates });
    }, []),

    // Conversation actions
    selectConversation: useCallback((conversationId: string | null) => {
      dispatch({ type: 'SET_SELECTED_CONVERSATION', payload: conversationId });
    }, []),

    updateConversation: useCallback((id: string, updates: Partial<Conversation>) => {
      dispatch({ type: 'UPDATE_CONVERSATION', payload: { id, updates } });
    }, []),

    removeConversation: useCallback((id: string) => {
      dispatch({ type: 'REMOVE_CONVERSATION', payload: id });
    }, []),

    // Message actions
    addMessage: useCallback((message: Message) => {
      dispatch({ type: 'ADD_MESSAGE', payload: message });
    }, []),

    updateMessage: useCallback((id: string, updates: Partial<Message>) => {
      dispatch({ type: 'UPDATE_MESSAGE', payload: { id, updates } });
    }, []),

    removeMessage: useCallback((id: string) => {
      dispatch({ type: 'REMOVE_MESSAGE', payload: id });
    }, []),

    // UI actions
    toggleSidebar: useCallback(() => {
      dispatch({ type: 'SET_SIDEBAR_OPEN', payload: !state.sidebarOpen });
    }, [state.sidebarOpen]),

    setSearchQuery: useCallback((query: string) => {
      dispatch({ type: 'SET_SEARCH_QUERY', payload: query });
    }, []),

    openModal: useCallback((modalId: string) => {
      dispatch({ type: 'SET_ACTIVE_MODAL', payload: modalId });
    }, []),

    closeModal: useCallback(() => {
      dispatch({ type: 'SET_ACTIVE_MODAL', payload: null });
    }, []),

    setTheme: useCallback((theme: 'light' | 'dark' | 'system') => {
      dispatch({ type: 'SET_THEME', payload: theme });
      setToStorage(`${STORAGE_KEYS.USER_PREFERENCES}_theme`, theme);
    }, []),

    toggleCompactMode: useCallback(() => {
      const newCompactMode = !state.compactMode;
      dispatch({ type: 'SET_COMPACT_MODE', payload: newCompactMode });
      setToStorage(`${STORAGE_KEYS.USER_PREFERENCES}_compact`, newCompactMode);
    }, [state.compactMode]),

    // Loading actions
    setLoading: useCallback((key: string, loading: boolean) => {
      dispatch({ type: 'SET_LOADING', payload: { key, loading } });
    }, []),

    // Error actions
    setError: useCallback((key: string, error: string | null) => {
      dispatch({ type: 'SET_ERROR', payload: { key, error } });
    }, []),

    clearErrors: useCallback(() => {
      dispatch({ type: 'CLEAR_ERRORS' });
    }, []),

    // Utility actions
    reset: useCallback(() => {
      dispatch({ type: 'RESET_STATE' });
    }, []),
  };

  // Hydrate state from localStorage on mount
  useEffect(() => {
    const theme = getFromStorage(`${STORAGE_KEYS.USER_PREFERENCES}_theme`, 'system');
    const compact = getFromStorage(`${STORAGE_KEYS.USER_PREFERENCES}_compact`, false);
    
    dispatch({
      type: 'HYDRATE_STATE',
      payload: {
        theme,
        compactMode: compact,
      },
    });
  }, []);

  // Update user state when auth user changes
  useEffect(() => {
    if (user !== state.user) {
      actions.setUser(user);
    }
  }, [user, state.user, actions]);

  // Auto-save critical state to localStorage
  useEffect(() => {
    if (state.user) {
      setToStorage(`${STORAGE_KEYS.USER_PREFERENCES}_user`, state.user);
    }
  }, [state.user]);

  const contextValue = {
    state,
    dispatch,
    actions,
  };

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
});

AppProvider.displayName = 'AppProvider';

// Hook to use App Context
export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
}

// Selector hooks for specific state slices
export function useAppState() {
  const { state } = useAppContext();
  return state;
}

export function useSelectedConversation() {
  const { state, actions } = useAppContext();
  const selectedConversation = state.conversations.find(
    conv => conv.id === state.selectedConversationId
  );
  return {
    conversation: selectedConversation || null,
    messages: selectedConversation ? state.messages[selectedConversation.id] || [] : [],
    selectConversation: actions.selectConversation,
  };
}

export function useUIState() {
  const { state, actions } = useAppContext();
  return {
    ...state,
    toggleSidebar: actions.toggleSidebar,
    setSearchQuery: actions.setSearchQuery,
    openModal: actions.openModal,
    closeModal: actions.closeModal,
    setTheme: actions.setTheme,
    toggleCompactMode: actions.toggleCompactMode,
  };
}

export function useAppLoading() {
  const { state, actions } = useAppContext();
  return {
    isLoading: (key: string) => state.loading[key] || false,
    setLoading: actions.setLoading,
  };
}

export function useAppErrors() {
  const { state, actions } = useAppContext();
  return {
    error: (key: string) => state.errors[key],
    setError: actions.setError,
    clearErrors: actions.clearErrors,
  };
}
