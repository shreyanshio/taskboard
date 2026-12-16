import * as React from 'react';
import { Button, type ButtonProps } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface IconButtonProps extends Omit<ButtonProps, 'size'> {
  'aria-label': string;
  size?: 'sm' | 'md';
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, size = 'md', variant = 'secondary', title, ...props }, ref) => (
    <Button
      ref={ref}
      variant={variant}
      size="icon"
      title={title ?? props['aria-label']}
      className={cn(size === 'sm' ? 'h-8 w-8 rounded-[8px]' : 'h-9.5 w-9.5', className)}
      {...props}
    />
  ),
);
IconButton.displayName = 'IconButton';
