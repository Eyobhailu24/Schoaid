import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Pagination({ className, ...props }: ComponentProps<'nav'>) {
  return <nav data-slot="pagination" className={cn('max-w-full', className)} {...props}/>;
}
export function PaginationContent({ className, ...props }: ComponentProps<'ul'>) {
  return <ul data-slot="pagination-content" className={cn('flex flex-wrap items-center justify-center gap-1 text-sm font-medium', className)} {...props}/>;
}
export function PaginationItem(props: ComponentProps<'li'>) { return <li {...props}/>; }
export function PaginationEllipsis({ label }: { label: string }) {
  return <span className="flex h-9 w-5 items-center justify-center text-sm font-medium text-muted-foreground"><span aria-hidden="true">…</span><span className="sr-only">{label}</span></span>;
}
