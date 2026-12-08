'use client';
import { useState } from 'react';
import { Eye,EyeOff } from 'lucide-react';
import { Input } from './input';
import { Button } from './button';
import { cn } from '@/lib/utils';
export function PasswordInput({showLabel,hideLabel,className,...props}:Omit<React.ComponentProps<typeof Input>,'type'>&{showLabel:string;hideLabel:string}){
  const [visible,setVisible]=useState(false);
  return <div className="relative"><Input {...props} className={cn('pr-14',className)} type={visible?'text':'password'}/><Button type="button" size="icon" variant="ghost" className="absolute right-0 top-0" aria-label={visible?hideLabel:showLabel} aria-pressed={visible} disabled={props.disabled} onClick={()=>setVisible(value=>!value)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</Button></div>;
}
