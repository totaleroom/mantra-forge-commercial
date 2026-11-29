import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) => (
  <input
    className={cn(
      'flex h-9 w-full rounded-[8px] border border-[#cac4d0] bg-white px-3 py-1 text-sm text-[#1c1b1b] shadow-sm transition-colors',
      'placeholder:text-[#79747e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(255,68,0,0.15)] focus-visible:border-[#1c1b1b]',
      'disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = 'Input';

export { Input };
