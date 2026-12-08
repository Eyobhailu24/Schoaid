'use client';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export function AdminSectionNav({ links, label }: {
    links: {
        href: string;
        label: string;
    }[];
    label: string;
}) {
    const pathname = usePathname(), active = links.filter(link => pathname === link.href || pathname.startsWith(link.href + '/')).sort((a, b) => b.href.length - a.href.length)[0]?.href;
    return <nav className="mb-5 flex flex-wrap gap-2" aria-label={label}>{links.map(link => <Button asChild key={link.href} variant={active === link.href ? 'secondary' : 'ghost'}><Link href={link.href} aria-current={active === link.href ? 'page' : undefined}>{link.label}</Link></Button>)}</nav>;
}
