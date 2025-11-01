// Master component exports for easy importing
// Chat components
export * from './chat';

// Common components
export * from './common';

// Layout components
export * from './layout';

// Authentication components
export * from './auth';

// UI components (shadcn/ui - readonly)
// These are the base UI components and should not be modified
// Only import them when building custom components
export {
  Button,
  Card,
  Dialog,
  Input,
  Avatar,
  Badge,
  ScrollArea,
  Tooltip,
  DropdownMenu,
  Sheet,
  Textarea,
} from './ui';

// Type exports for component props
export type { BaseComponentProps } from '@/types';
