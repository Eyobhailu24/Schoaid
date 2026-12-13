import { api } from '@/lib/api/client';
import type { Locale } from '@/i18n/messages';
export type HelpReply={answer:string;mode:string;sources:{title:string;url:string}[];actions?:{title:string;url:string}[]};
export type ConversationMessage={id:string;role:'user'|'assistant';text:string;sources?:HelpReply['sources'];actions?:HelpReply['actions']};
export function requestHelp(question:string,locale:Locale,context:{page?:string;roadmap?:{applicationId:string;stepId:string};history:{role:'user'|'assistant';text:string}[]},signal:AbortSignal){
 return api<HelpReply>('/help/chat',{method:'POST',body:JSON.stringify({question,locale,context}),signal});
}
// General context contains only route categories. Roadmap requests separately identify an owned step.
export function helpPage(pathname:string):string{
 const path=pathname.replace(/^\/(en|am)(?=\/|$)/,'').split('/').filter(Boolean);
 if(!path.length)return 'home';
 if(path[0]==='profile')return ({account:'profile',security:'security',study:'study',preferences:'preferences',sessions:'sessions'} as Record<string,string>)[path[1]]??'profile';
 return ({dashboard:'applications',scholarships:'discover',applications:'applications',saved:'saved',guides:'guides',reviews:'reviews',pricing:'pricing',billing:'billing',help:'help',support:'support','sign-in':'sign-in','forgot-password':'password-reset','reset-password':'password-reset'} as Record<string,string>)[path[0]]??'home';
}
export function cleanChatText(text:string){return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email removed]').replace(/https?:\/\/\S+/gi,'[link removed]').replace(/\b\d{6,}\b/g,'[number removed]').replace(/((?:password|passcode|otp|secret|token)\s*(?:is|:|=)\s*)\S+/gi,'$1[secret removed]');}
