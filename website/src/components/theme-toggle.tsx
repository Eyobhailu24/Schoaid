'use client';
import { useTheme } from 'next-themes';
import { Moon,Sun } from 'lucide-react';
import { Button } from './ui/button';
export function ThemeToggle({locale='en'}:{locale?:'en'|'am'}) {
 const {resolvedTheme,setTheme}=useTheme();
 return <Button variant="ghost" className="relative size-10 shrink-0 p-0" aria-label={locale==='am'?'ገጽታ ቀይር':'Toggle color theme'}
   onClick={()=>setTheme(resolvedTheme==='dark'?'light':'dark')}>
   <Sun size={18} className="rotate-0 scale-100 transition-transform dark:-rotate-90 dark:scale-0"/>
   <Moon size={18} className="absolute rotate-90 scale-0 transition-transform dark:rotate-0 dark:scale-100"/>
 </Button>;
}
