'use client';

import * as React from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

const Select = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;

function SelectTrigger({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return <SelectPrimitive.Trigger data-slot="select-trigger" className={cn(
    'flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none transition-[background-color,border-color,box-shadow] hover:border-primary/50 hover:bg-accent/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:pointer-events-none disabled:opacity-50 data-[placeholder]:text-muted-foreground data-[state=open]:border-primary data-[state=open]:bg-accent/40 aria-invalid:border-destructive [&>span]:truncate', className,
  )} {...props}>{children}<SelectPrimitive.Icon asChild><ChevronDown className="size-4 shrink-0 text-muted-foreground"/></SelectPrimitive.Icon></SelectPrimitive.Trigger>;
}

function SelectContent({ className, children, position = 'popper', sideOffset = 6, ...props }: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return <SelectPrimitive.Portal><SelectPrimitive.Content data-slot="select-content" position={position} sideOffset={sideOffset} className={cn(
    'z-50 max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-input/60 bg-popover text-popover-foreground shadow-xl outline-none', className,
  )} {...props}>
    <SelectPrimitive.ScrollUpButton className="flex h-7 items-center justify-center bg-popover text-primary"><ChevronUp size={16}/></SelectPrimitive.ScrollUpButton>
    <SelectPrimitive.Viewport className="p-1.5">{children}</SelectPrimitive.Viewport>
    <SelectPrimitive.ScrollDownButton className="flex h-7 items-center justify-center bg-popover text-primary"><ChevronDown size={16}/></SelectPrimitive.ScrollDownButton>
  </SelectPrimitive.Content></SelectPrimitive.Portal>;
}

function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return <SelectPrimitive.Item data-slot="select-item" className={cn(
    'relative flex min-h-10 w-full cursor-default select-none items-center rounded-lg py-2 pl-3 pr-9 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[state=checked]:bg-secondary data-[state=checked]:text-accent-foreground data-[state=checked]:hover:bg-accent data-[state=checked]:data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-45', className,
  )} {...props}><SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText><span className="absolute right-3 flex size-4 items-center justify-center text-primary"><SelectPrimitive.ItemIndicator><Check size={15}/></SelectPrimitive.ItemIndicator></span></SelectPrimitive.Item>;
}

function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return <SelectPrimitive.Label data-slot="select-label" className={cn('px-3 py-2 text-xs font-medium text-muted-foreground', className)} {...props}/>;
}
function SelectSeparator({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return <SelectPrimitive.Separator data-slot="select-separator" className={cn('my-1 h-px bg-input/50', className)} {...props}/>;
}

export { Select, SelectGroup, SelectValue, SelectTrigger, SelectContent, SelectItem, SelectLabel, SelectSeparator };
