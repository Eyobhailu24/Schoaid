'use client';
import dynamic from 'next/dynamic';
import { createContext,useContext,useEffect,useRef,useState } from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAccount } from '@/features/account/hooks/use-account';
import { ApiError } from '@/lib/api/client';
import { assistantMessages } from '@/i18n/assistant';
import { roadmapMessages } from '@/i18n/roadmaps';
import type { Locale } from '@/i18n/messages';
import { cleanChatText,helpPage,requestHelp,type ConversationMessage } from '../api';

const ChatPanel=dynamic(()=>import('./chat-panel').then(module=>module.ChatPanel),{ssr:false,loading:()=> <ChatLoading/>});
type Thread={scope:string;messages:ConversationMessage[];open:boolean;loaded:boolean;pending:boolean;error:string;draft:string};
type Value=Omit<Thread,'scope'|'loaded'>&{locale:Locale;openChat:()=>void;closeChat:()=>void;newChat:()=>void;setDraft:(text:string)=>void;send:(text:string,retry?:boolean)=>Promise<void>;launcher:React.RefObject<HTMLButtonElement|null>};
const AssistantContext=createContext<Value|null>(null);
export function useAssistant(){const value=useContext(AssistantContext);if(!value)throw new Error('Assistant provider is required.');return value;}
function ChatLoading(){const chat=useAssistant();return chat.open?<div role="status" className="fixed bottom-20 right-4 z-50 max-w-[calc(100vw-2rem)] rounded-2xl bg-popover p-5 text-sm text-popover-foreground shadow-xl">{assistantMessages[chat.locale].opening}</div>:null;}
export function AssistantProvider({locale,children}:{locale:Locale;children:React.ReactNode}){
 const t=assistantMessages[locale],account=useAccount(),pathname=usePathname();
 const match=pathname.match(/^\/(?:en|am)\/applications\/([a-f0-9-]{36})\/roadmap\/stages\/[a-f0-9-]{36}\/steps\/([a-f0-9-]{36})$/i),roadmap=match?{applicationId:match[1],stepId:match[2]}:undefined;
 const scope=locale+':'+(account.data?.id??'guest')+':'+(roadmap?roadmap.applicationId+':'+roadmap.stepId:'general');
 const fresh=():Thread=>({scope,messages:[],open:false,loaded:false,pending:false,error:'',draft:''});
 const [thread,setThread]=useState<Thread>(fresh),abort=useRef<AbortController|null>(null),sequence=useRef(0),launcher=useRef<HTMLButtonElement>(null);
 const current=thread.scope===scope?thread:fresh();
 useEffect(()=>{abort.current?.abort();sequence.current++;setThread({scope,messages:[],open:false,loaded:false,pending:false,error:'',draft:''});return()=>{abort.current?.abort();};},[scope]);
 useEffect(()=>{const reset=()=>{abort.current?.abort();sequence.current++;setThread({scope,messages:[],open:false,loaded:false,pending:false,error:'',draft:''});};window.addEventListener('schoaid:account-reset',reset);return()=>window.removeEventListener('schoaid:account-reset',reset);},[scope]);
 function change(patch:Partial<Thread>){setThread(previous=>({...((previous.scope===scope)?previous:fresh()),...patch}));}
 function newChat(){abort.current?.abort();sequence.current++;change({messages:[],error:'',pending:false,draft:''});}
 async function send(raw:string,retry=false){
  const question=cleanChatText(raw.trim());if(question.length<3||question.length>400||current.pending)return;
  abort.current?.abort();const controller=new AbortController();abort.current=controller;const turn=++sequence.current;
  const messages=retry?current.messages.slice(0,-1):current.messages;
  const user:ConversationMessage={id:'u-'+turn,role:'user',text:question};
  change({messages:[...messages,user].slice(-24),pending:true,error:'',draft:''});
  try{
   const result=await requestHelp(question,locale,{page:helpPage(pathname),...(roadmap?{roadmap}:{}),history:messages.slice(-8).map(({role,text})=>({role,text:text.slice(0,1800)}))},controller.signal);
   if(controller.signal.aborted||turn!==sequence.current)return;
   setThread(previous=>previous.scope===scope?{...previous,pending:false,messages:[...previous.messages,{id:'a-'+turn,role:'assistant',text:result.answer,sources:result.sources,actions:result.actions}].slice(-24) as ConversationMessage[]}:previous);
  }catch(error){if(!controller.signal.aborted&&turn===sequence.current)change({pending:false,error:error instanceof ApiError&&error.status===429?t.limit:error instanceof ApiError&&error.status===403&&roadmap?roadmapMessages[locale].expired:t.error});}
 }
 const hidden=pathname.startsWith(`/${locale}/admin`);
 return <AssistantContext.Provider value={{...current,locale,launcher,openChat:()=>change({open:true,loaded:true}),closeChat:()=>change({open:false}),newChat,setDraft:text=>change({draft:text}),send}}>
  {children}
  {!hidden&&<><Button ref={launcher} aria-label={t.open} aria-haspopup="dialog" aria-expanded={current.open} className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 rounded-full px-5 shadow-lg sm:bottom-6 sm:right-6 ${current.open?'invisible':''}`} onClick={()=>change({open:true,loaded:true})}><MessageCircle size={21} aria-hidden="true"/>{t.title}</Button>{current.loaded&&<ChatPanel/>}</>}
 </AssistantContext.Provider>;
}
