import * as React from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn(
        'flex min-h-[80px] w-full rounded-[8px] border border-[#cac4d0] bg-white px-3 py-2 text-sm text-[#1c1b1b] shadow-sm',
        'placeholder:text-[#79747e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(255,68,0,0.15)] focus-visible:border-[#1c1b1b]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
