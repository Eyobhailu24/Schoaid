import { cn } from '@/lib/utils';
export function Logo({compact=false,className}:{compact?:boolean;className?:string}) {
 return <span className={cn('inline-flex items-center gap-2.5',className)}>
   <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-primary text-primary-foreground shadow-[0_6px_18px_-8px_#2585f580]">
     <svg viewBox="0 0 32 32" fill="none" className="size-7" aria-hidden="true">
       <path d="M24 8H13a5 5 0 0 0 0 10h6a3 3 0 0 1 0 6H8" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
       <path d="m20 4 5 4-5 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
     </svg>
   </span>
   {!compact&&<span className="text-[23px] font-bold tracking-[-.055em]">Scho<span className="text-primary">aid</span></span>}
 </span>;
}
