import { api } from '@/lib/api/client';
import type { Locale } from '@/i18n/messages';
export type PlaygroundResult={answer:string;mode:string;sources:{title:string;url:string}[];passages:{title:string;url:string;text:string;kind?:string}[]};
export function testKnowledge(input:{question:string;locale:Locale;generate:boolean;page?:string}) {
 return api<PlaygroundResult>('/admin/knowledge/playground',{method:'POST',body:JSON.stringify(input)});
}
