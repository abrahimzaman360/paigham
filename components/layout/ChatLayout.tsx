'use client';

import React, { memo, useState } from 'react';
import { useAuth } from '@/contexts';
import { cn } from '@/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Menu,
  Search,
  Settings,
  LogOut,
  User,
  Moon,
  Sun,
  Bell,
  Shield,
} from 'lucide-react';
import { ConversationList, ConversationSearch } from './ConversationList';
import { generateInitials } from '@/utils';
import type { Conversation } from '@/types';

interface ChatLayoutProps {
  children: React.ReactNode;
  conversations?: Conversation[];
  selectedConversationId?: string;
  onSelectConversation?: (conversation: Conversation) => void;
  onSignOut?: () => void;
  className?: string;
}

export const ChatLayout = memo<ChatLayoutProps>(({
  children,
  conversations = [],
  selectedConversationId,
  onSelectConversation,
  onSignOut,
  className,
}) => {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Please sign in</h2>
          <p className="text-muted-foreground">You need to be logged in to use the chat.</p>
        </div>
      </div>
    );
  }

  const filteredConversations = conversations.filter(conv => 
    !searchQuery || 
    conv.other_participant?.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.last_message?.content?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={cn('flex h-screen bg-background', className)}>
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex lg:flex-col lg:w-80 lg:border-r lg:bg-muted/5">
        <ChatHeader 
          user={user} 
          onSignOut={onSignOut}
          onSearchChange={setSearchQuery}
          searchQuery={searchQuery}
        />
        <ConversationList
          conversations={filteredConversations}
          selectedConversationId={selectedConversationId}
          onSelectConversation={onSelectConversation}
        />
      </div>

      {/* Mobile Sidebar */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-80 p-0">
          <SheetHeader className="p-4 border-b">
            <SheetTitle>Conversations</SheetTitle>
          </SheetHeader>
          <ChatHeader 
            user={user} 
            onSignOut={onSignOut}
            onSearchChange={setSearchQuery}
            searchQuery={searchQuery}
            compact
          />
          <ConversationList
            conversations={filteredConversations}
            selectedConversationId={selectedConversationId}
            onSelectConversation={(conversation) => {
              onSelectConversation?.(conversation);
              setSidebarOpen(false);
            }}
          />
        </SheetContent>
      </Sheet>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <div className="lg:hidden flex items-center justify-between p-4 border-b">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </Button>
          
          <div className="flex-1 text-center">
            <h1 className="font-semibold">Paigham</h1>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="w-8 h-8 rounded-full p-0">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={user.avatar_url} />
                  <AvatarFallback className="bg-primary/10 text-xs">
                    {generateInitials(user.username || user.email)}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>
                <User className="w-4 h-4 mr-2" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Shield className="w-4 h-4 mr-2" />
                Privacy
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onSignOut}>
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Chat Content */}
        <div className="flex-1 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
});

ChatLayout.displayName = 'ChatLayout';

// Chat Header Component
interface ChatHeaderProps {
  user: any;
  onSignOut?: () => void;
  onSearchChange?: (query: string) => void;
  searchQuery?: string;
  compact?: boolean;
}

const ChatHeader = memo<ChatHeaderProps>(({
  user,
  onSignOut,
  onSearchChange,
  searchQuery = '',
  compact = false,
}) => {
  return (
    <div className={cn('border-b bg-background', compact ? 'p-3' : 'p-4')}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary/80 rounded-lg flex items-center justify-center text-primary-foreground font-bold">
            P
          </div>
          <div>
            <h2 className="font-semibold">Paigham</h2>
            <p className="text-xs text-muted-foreground">Secure Messenger</p>
          </div>
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="w-8 h-8 rounded-full p-0">
              <Avatar className="w-8 h-8">
                <AvatarImage src={user.avatar_url} />
                <AvatarFallback className="bg-primary/10 text-xs">
                  {generateInitials(user.username || user.email)}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <div className="px-2 py-1.5 text-sm">
              <div className="font-medium">{user.username}</div>
              <div className="text-muted-foreground">{user.email}</div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="w-4 h-4 mr-2" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Shield className="w-4 h-4 mr-2" />
              Privacy
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Bell className="w-4 h-4 mr-2" />
              Notifications
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onSignOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      
      {!compact && (
        <ConversationSearch
          value={searchQuery}
          onChange={onSearchChange || (() => {})}
        />
      )}
    </div>
  );
});

ChatHeader.displayName = 'ChatHeader';

// Sidebar Toggle Component for Mobile
interface SidebarToggleProps {
  onToggle: () => void;
  className?: string;
}

export const SidebarToggle = memo<SidebarToggleProps>(({
  onToggle,
  className,
}) => {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onToggle}
      className={cn('lg:hidden', className)}
    >
      <Menu className="w-5 h-5" />
    </Button>
  );
});

SidebarToggle.displayName = 'SidebarToggle';

// Chat Container Component (Main chat area wrapper)
interface ChatContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const ChatContainer = memo<ChatContainerProps>(({
  children,
  className,
}) => {
  return (
    <div className={cn('flex flex-col h-full', className)}>
      {children}
    </div>
  );
});

ChatContainer.displayName = 'ChatContainer';
