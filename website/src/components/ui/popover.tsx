'use client';

import * as React from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;
const PopoverAnchor = PopoverPrimitive.Anchor;

function PopoverContent({ className, align = 'center', sideOffset = 8, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return <PopoverPrimitive.Portal><PopoverPrimitive.Content
    data-slot="popover-content" align={align} sideOffset={sideOffset}
    className={cn('z-50 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-input/50 bg-popover p-3 text-popover-foreground shadow-xl outline-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95', className)}
    {...props}
  /></PopoverPrimitive.Portal>;
}

export { Popover, PopoverTrigger, PopoverAnchor, PopoverContent };
