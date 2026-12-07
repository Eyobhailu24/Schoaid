import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const variants = cva(
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-[background,color,box-shadow,transform] disabled:pointer-events-none disabled:opacity-50',
  { variants: { variant: {
    primary: 'bg-primary text-primary-foreground shadow-[0_6px_16px_-8px_#2585f580] hover:bg-primary/90',
    outline: 'border border-transparent bg-card text-foreground shadow-xs hover:bg-accent',
    ghost: 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
  } }, defaultVariants: { variant: 'primary' } },
);

export function Button({ asChild = false, variant, className, ...props }: React.ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'button';
  return <Component data-slot="button" className={twMerge(clsx(variants({ variant }), className))} {...props} />;
}
