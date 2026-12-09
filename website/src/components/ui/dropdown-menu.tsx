'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { DropdownMenu as Menu } from 'radix-ui';
import { cn } from '@/lib/utils';

const DropdownMenu = Menu.Root;
const DropdownMenuTrigger = Menu.Trigger;
const DropdownMenuRadioGroup = Menu.RadioGroup;

function DropdownMenuContent({ className, sideOffset = 6, ...props }: React.ComponentProps<typeof Menu.Content>) {
  return <Menu.Portal><Menu.Content data-slot="dropdown-menu-content" sideOffset={sideOffset} collisionPadding={8} className={cn('z-50 min-w-36 max-w-[calc(100vw-1rem)] rounded-xl border border-input/50 bg-popover p-1 text-sm font-medium text-popover-foreground shadow-xl outline-none', className)} {...props}/></Menu.Portal>;
}

function DropdownMenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof Menu.RadioItem>) {
  return <Menu.RadioItem data-slot="dropdown-menu-radio-item" className={cn('relative flex min-h-11 cursor-default select-none items-center rounded-lg py-2 pl-8 pr-3 text-sm font-medium outline-none hover:bg-accent hover:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[state=checked]:text-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-50', className)} {...props}><span className="absolute left-2 flex size-4 items-center justify-center"><Menu.ItemIndicator><Check size={14}/></Menu.ItemIndicator></span>{children}</Menu.RadioItem>;
}

export { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem };
