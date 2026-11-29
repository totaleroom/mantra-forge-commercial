import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4400]/30 disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        default:
          'bg-[#1c1b1b] text-white hover:bg-[#2a2929] border border-[#1c1b1b] rounded-[8px] shadow-sm',
        accent:
          'bg-[rgba(255,68,0,0.08)] text-[#ff4400] border border-[rgba(255,68,0,0.2)] hover:bg-[rgba(255,68,0,0.14)] rounded-[8px]',
        destructive: 'bg-[#ea4335] text-white hover:bg-[#d93025] rounded-[8px]',
        outline:
          'border border-[#cac4d0] bg-white text-[#444748] hover:bg-[#f6f3f2] rounded-[8px]',
        secondary: 'bg-[#f6f3f2] text-[#1c1b1b] hover:bg-[#f0eded] border border-[#cac4d0] rounded-[8px]',
        ghost: 'hover:bg-[#f6f3f2] text-[#444748] rounded-[8px]',
        link: 'text-[#ff4400] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-10 px-6',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  )
);
Button.displayName = 'Button';

export { Button, buttonVariants };
