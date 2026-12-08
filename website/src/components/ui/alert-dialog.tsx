'use client';
import { cn } from '@/lib/utils';
import { AlertDialog as Primitive } from 'radix-ui';
import * as React from 'react';
import { buttonVariants } from './button';
export const AlertDialog = Primitive.Root;
export const AlertDialogTrigger = Primitive.Trigger;
export const AlertDialogTitle = Primitive.Title;
export const AlertDialogDescription = Primitive.Description;
export function AlertDialogContent({ className, ...props }: React.ComponentProps<typeof Primitive.Content>) { return <Primitive.Portal><Primitive.Overlay className="fixed inset-0 z-50 bg-overlay"/><Primitive.Content className={cn('fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-transparent bg-popover p-6 text-popover-foreground shadow-xl', className)} {...props}/></Primitive.Portal>; }
export function AlertDialogAction({ className, ...props }: React.ComponentProps<typeof Primitive.Action>) { return <Primitive.Action className={cn(buttonVariants({ variant: 'destructive' }), className)} {...props}/>; }
export function AlertDialogCancel({ className, ...props }: React.ComponentProps<typeof Primitive.Cancel>) { return <Primitive.Cancel className={cn(buttonVariants({ variant: 'outline' }), className)} {...props}/>; }
