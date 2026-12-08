import { cn } from '@/lib/utils';
import * as React from 'react';
export function Table({ className, ...props }: React.ComponentProps<'table'>) { return <div className="relative w-full overflow-x-auto"><table data-slot="table" className={cn('w-full caption-bottom text-sm', className)} {...props}/></div>; }
export function TableHeader(props: React.ComponentProps<'thead'>) { return <thead className="bg-secondary text-secondary-foreground" {...props}/>; }
export function TableBody(props: React.ComponentProps<'tbody'>) { return <tbody {...props}/>; }
export function TableRow({ className, ...props }: React.ComponentProps<'tr'>) { return <tr className={cn('border-b border-border transition-colors hover:bg-accent/50', className)} {...props}/>; }
export function TableHead({ className, ...props }: React.ComponentProps<'th'>) { return <th className={cn('h-12 px-4 text-left font-medium whitespace-nowrap', className)} {...props}/>; }
export function TableCell({ className, ...props }: React.ComponentProps<'td'>) { return <td className={cn('p-4 align-middle', className)} {...props}/>; }
