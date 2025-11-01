'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { EncryptionService } from '@/lib/encryption';
import type { User, AuthContextType, AsyncState } from '@/types';
import { STORAGE_KEYS, ENCRYPTION_CONFIG } from '@/constants';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  // Initialize auth state
  const initializeAuth = useCallback(async () => {
    try {
      setLoading(true);
      
      // Get current user from Supabase
      const {
        data: { user: supabaseUser },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        console.error('Error fetching user:', userError);
        setUser(null);
        return;
      }

      if (supabaseUser) {
        // Fetch additional user profile data
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', supabaseUser.id)
          .single();

        if (profileError) {
          console.error('Error fetching profile:', profileError);
          // Continue with basic user data if profile fetch fails
        }

        // Combine Supabase user data with profile
        const userProfile: User = {
          id: supabaseUser.id,
          email: supabaseUser.email || '',
          username: profile?.username || supabaseUser.email?.split('@')[0] || '',
          avatar_url: profile?.avatar_url || null,
          public_key: profile?.public_key || '',
          last_seen: profile?.last_seen || new Date().toISOString(),
          created_at: supabaseUser.created_at || '',
          updated_at: profile?.updated_at || supabaseUser.updated_at || '',
        };

        setUser(userProfile);
        
        // Initialize encryption if user exists
        await initializeEncryption(userProfile);
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error('Error initializing auth:', error);
      setUser(null);
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  }, []);

  // Initialize encryption for user
  const initializeEncryption = async (user: User) => {
    try {
      // Check if we have a stored encryption key
      let encryptionKey = localStorage.getItem(STORAGE_KEYS.ENCRYPTION_KEY);
      
      if (!encryptionKey) {
        // Generate new encryption key
        const newKey = await EncryptionService.generateEncryptionKey();
        encryptionKey = newKey;
        localStorage.setItem(STORAGE_KEYS.ENCRYPTION_KEY, encryptionKey);
      }

      // Verify key is still valid (not expired)
      const keyAge = Date.now() - parseInt(encryptionKey.split('_')[1] || '0');
      if (keyAge > ENCRYPTION_CONFIG.MAX_KEY_AGE) {
        // Key expired, generate new one
        const newKey = await EncryptionService.generateEncryptionKey();
        localStorage.setItem(STORAGE_KEYS.ENCRYPTION_KEY, newKey);
      }
    } catch (error) {
      console.error('Error initializing encryption:', error);
    }
  };

  // Sign in function
  const signIn = useCallback(async (email: string, password: string) => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data.user) {
        // Initialize auth state with new user
        await initializeAuth();
      }
    } catch (error) {
      console.error('Sign in error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [initializeAuth]);

  // Sign up function
  const signUp = useCallback(async (email: string, password: string, username: string) => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data.user) {
        // Create user profile
        const { error: profileError } = await supabase
          .from('profiles')
          .insert([
            {
              id: data.user.id,
              username,
              email: email,
              public_key: '', // Will be generated after profile creation
              last_seen: new Date().toISOString(),
            },
          ]);

        if (profileError) {
          console.error('Error creating profile:', profileError);
          throw new Error('Failed to create user profile');
        }

        // Generate encryption key for new user
        const encryptionKey = await EncryptionService.generateEncryptionKey();
        localStorage.setItem(STORAGE_KEYS.ENCRYPTION_KEY, encryptionKey);

        // Initialize auth state with new user
        await initializeAuth();
      }
    } catch (error) {
      console.error('Sign up error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [initializeAuth]);

  // Sign out function
  const signOut = useCallback(async () => {
    try {
      setLoading(true);
      
      const { error } = await supabase.auth.signOut();
      
      if (error) {
        throw new Error(error.message);
      }

      // Clear local state and storage
      setUser(null);
      localStorage.removeItem(STORAGE_KEYS.ENCRYPTION_KEY);
      localStorage.removeItem(STORAGE_KEYS.CACHE_CONVERSATIONS);
      localStorage.removeItem(STORAGE_KEYS.CACHE_MESSAGES);
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  // Refresh user data
  const refreshUser = useCallback(async () => {
    if (!user) return;
    
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error) {
        console.error('Error refreshing user profile:', error);
        return;
      }

      if (profile) {
        setUser(prev => prev ? {
          ...prev,
          username: profile.username,
          avatar_url: profile.avatar_url,
          public_key: profile.public_key,
          last_seen: profile.last_seen,
          updated_at: profile.updated_at,
        } : null);
      }
    } catch (error) {
      console.error('Error refreshing user:', error);
    }
  }, [user]);

  // Set up auth state listener
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          if (session?.user) {
            await initializeAuth();
          }
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          localStorage.removeItem(STORAGE_KEYS.ENCRYPTION_KEY);
          localStorage.removeItem(STORAGE_KEYS.CACHE_CONVERSATIONS);
          localStorage.removeItem(STORAGE_KEYS.CACHE_MESSAGES);
        }
      }
    );

    // Initialize auth on mount
    if (!initialized) {
      initializeAuth();
    }

    return () => {
      subscription?.unsubscribe();
    };
  }, [initializeAuth, initialized]);

  const value: AuthContextType = {
    user,
    loading,
    initialized,
    signIn,
    signUp,
    signOut,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook to use auth context
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// HOC for protected routes
export function withAuth<P extends object>(
  Component: React.ComponentType<P>
) {
  return function AuthenticatedComponent(props: P) {
    const { user, loading, initialized } = useAuth();
    
    if (!initialized || loading) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      );
    }
    
    if (!user) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h2>
            <p className="text-gray-600 mb-4">Please sign in to access this page.</p>
            <a
              href="/login"
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Sign In
            </a>
          </div>
        </div>
      );
    }
    
    return <Component {...props} />;
  };
}
