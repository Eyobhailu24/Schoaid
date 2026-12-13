import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import { destination,destinationUrl,type Destination,type Viewer } from '../knowledge/destinations.ts';
import { emailPasswordEnabled } from '../../config/env.ts';
import { emailEnabled } from '../../integrations/email.ts';
export type Passage={id:string;title:string;answer:string;locale:string;kind:'platform'|'article';destination:string|null;slug:string|null;topic:string|null};
export type HelpContext={page?:Destination;roadmap?:{applicationId:string;stepId:string};history?:{role:'user'|'assistant';text:string}[]};
export function cleanHelpText(text:string){return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email removed]').replace(/https?:\/\/\S+/gi,'[link removed]').replace(/\b\d{6,}\b/g,'[number removed]').replace(/((?:password|passcode|otp|secret|token)\s*(?:is|:|=)\s*)\S+/gi,'$1[secret removed]');}
const stop=new Set('a an about am are as at and be can could do does for from has have how i in is it me my of on or our should that the this to was we what when where which who why will with would you your website schoaid please help removed email number link'.split(' ').concat(['እንዴት','ምን','ነው','የት','እኔ','እና','እፈልጋለሁ']));
const typo:Record<string,string>={pasword:'password',passwrod:'password',passward:'password',pass:'password',scholarhips:'scholarship',scholarships:'scholarship',log:'login',schoaid:'schoaid'};
export function topicHint(text:string){
 const q=text.toLowerCase();
 if(/(?:road\s?maps?|application journey|መንገድ ካርታ)/iu.test(q))return 'roadmaps';
 if(/(?:new here|new to|getting started|get started|first time|beginner|where to start|ጀማሪ|የት ልጀምር)/u.test(q))return 'about';
 if(/(?:forgot|reset|recover|can.?t remember|don.?t remember|ረሳሁ|ረሱ|መመለስ)/u.test(q)&&/(?:pass|login|sign|access|ቃል|ቃሌ|መግባት)/u.test(q))return 'password-reset';
 if(/(?:password|pasword|passwrod|passward|pass word|ይለፍ|ፓስዎርድ)/u.test(q)&&/(?:change|update|edit|new|ቀይር|መቀየር|ልቀይር|ማዘመን)/u.test(q))return 'password-change';
 if(/(?:what (?:is|does)|what.?s|tell me about|how (?:does|do) (?:this|it)|ምንድን|ምን ነው|ይሰራል)/u.test(q)&&/(?:\b(?:website|site|schoaid|this|it)\b|ድረ|ስኮኤድ)/u.test(q))return 'about';
 if(/(?:change|edit|update|ቀይር|መቀየር|ልቀይር)/u.test(q)&&/(?:email|name|ኢሜይል|ስም)/u.test(q))return 'account-details';
 if(/(?:study profile|education|citizenship|eligible|eligibility|qualify|የትምህርት መገለጫ|ዜግነት|ብቁ)/u.test(q))return 'study';
 if(/(?:edit|update|change)/u.test(q)&&/profile/u.test(q))return 'account-details';
 if(/(?:billing|pending|payment|receipt|telebirr|cancel.*(?:premium|subscription)|ክፍያ|ደረሰኝ|ቴሌብር)/u.test(q))return 'billing';
 if(/(?:language|amharic|english|dark mode|light mode|theme|ቋንቋ|ጨለማ|ገጽታ)/u.test(q))return 'appearance';
 if(/(?:delete|close|remove|መዝጋት|ሰርዝ)/u.test(q)&&/(?:account|መለያ)/u.test(q))return 'closure';
 if(/(?:sign out|log out|logout|signout|sessions|devices|መውጣት|ክፍለ|መሣሪያ)/u.test(q))return 'sessions';
 if(/(?:my space|dashboard|workspace|የእኔ ቦታ|ዳሽቦርድ)/u.test(q))return 'workspace';
 if(/(?:save|saved|bookmark|favourite|favorite|አስቀምጥ|ያስቀመጥ|ላስቀምጥ|ማስቀመጥ|የተቀመጡ)/u.test(q))return 'saved';
 if(/(?:review|feedback|essay|ግምገማ|አስተያየት)/u.test(q))return 'reviews';
 if(/(?:road\s?maps?|application journey|መንገድ ካርታ)/iu.test(q))return 'roadmaps';
 if(/(?:apply|application|checklist|ማመልከቻ|ተግባር)/u.test(q))return 'applications';
 if(/(?:price|cost|how much|premium|ዋጋ|ስንት|ፕሪሚየም)/u.test(q)&&!/(?:review|feedback|refund|document|essay|ግምገማ)/u.test(q))return 'premium';
 return undefined;
}
export function isFollowUp(text:string){return /^(?:where (?:is|do i find) (?:it|that)|how (?:do i do that|exactly)|(?:can you )?explain (?:more|that)|tell me more|what (?:next|if|about (?:that|it|my password))|and |it (?:does|is)|i (?:don.?t|can.?t)|የት ነው|የት ላግኝ|ከዚያ|እንዴት ነው)/iu.test(text.trim());}
export function isWebsiteQuestion(question:string){
 const topic=topicHint(question);
 if(topic&&['about','password-reset','password-change','account-details','appearance','closure','sessions','workspace','saved','reviews','premium'].includes(topic))return true;
 if(topic==='roadmaps')return /(?:what is .*roadmap|where.*roadmap|how.*(?:start|find|open|access|resume).*roadmap|roadmap.*(?:feature|access|subscription|expire)|መንገድ ካርታ.*(?:ምን|የት|ልጀምር|መጀመር|መቀጠል))/iu.test(question);
 return topic==='billing'&&/(?:premium|subscription|telebirr|schoaid|receipt|ደረሰኝ|ቴሌብር)/iu.test(question);
}
export async function retrieveHelp(question:string,locale:string,context:HelpContext={}){
 const previous=context.history?.filter(entry=>entry.role==='user').slice(-2).map(entry=>cleanHelpText(entry.text)).join(' ')??'';
 const input=isFollowUp(question)?question+' '+(previous||context.page||''):question;
 const hint=topicHint(question)??topicHint(input)??(isFollowUp(question)&&!previous&&context.page?({security:'password-change',profile:'account-details',study:'study',billing:'billing',pricing:'premium'} as Record<string,string>)[context.page]:undefined);
 const words=[...new Set((input.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)??[]).map(word=>typo[word]??word))].filter(word=>!stop.has(word)).slice(0,24);
 if(!words.length&&!hint)return [];
 const query=words.length?words.join(' | '):'schoaid';
 return (await db.execute<Passage>(sql`WITH records AS (
  SELECT g.id::text,'platform'::text AS kind,g.published->>'title' AS title,g.published->>'body' AS answer,g.published->>'keywords' AS keywords,g.locale,g.published->>'destination' AS destination,NULL::text AS slug,g.seed_key AS topic
  FROM app.platform_guidance g WHERE g.published IS NOT NULL AND g.state<>'archived' AND g.locale=${locale}
  UNION ALL SELECT r.id::text||':'||ch.position,'article',ch.title,ch.passage,ch.keywords,ch.locale,NULL,a.slug,NULL
  FROM app.help_chunks ch JOIN app.help_article_revisions r ON r.id=ch.revision_id JOIN app.help_articles a ON a.id=r.article_id WHERE r.state='published' AND r.locale=${locale}
 ) SELECT id,kind,title,answer,locale,destination,slug,topic FROM records CROSS JOIN LATERAL(SELECT to_tsquery('simple',${query}) AS q) search
 WHERE topic=${hint??null} OR to_tsvector('simple',title||' '||keywords||' '||answer)@@search.q
 ORDER BY CASE WHEN topic=${hint??null} THEN 1 ELSE 0 END DESC,
 ts_rank(to_tsvector('simple',title||' '||keywords||' '||answer),search.q) DESC,id LIMIT 4`)).rows;
}
export function helpSource(entry:Passage,locale:string,viewer:Viewer){
 const key=destination.safeParse(entry.destination);
 return {title:entry.title,url:entry.kind==='platform'?destinationUrl(key.success?key.data:'help',locale,viewer):`/${locale}/help?article=${encodeURIComponent(entry.slug??'')}#${entry.slug}`};
}
export async function currentHelpFacts(topic:string|null,locale:'en'|'am'){
 if(topic==='registration'){
  const methods=[emailPasswordEnabled?(locale==='am'?'ኢሜይልና የይለፍ ቃል':'email and password'):null,emailEnabled()?(locale==='am'?'የኢሜይል ኮድ':'email code'):null,
   process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET?'Google':null,process.env.FACEBOOK_CLIENT_ID&&process.env.FACEBOOK_CLIENT_SECRET?'Facebook':null,process.env.TELEGRAM_CLIENT_ID&&process.env.TELEGRAM_CLIENT_SECRET?'Telegram':null].filter(Boolean);
  return methods.length?(locale==='am'?'በአሁኑ ጊዜ የተዋቀሩ ዘዴዎች፦ ':'Currently configured sign-in methods: ')+methods.join(', ')+'.':'';
 }
 if(topic==='premium'){
  const prices=(await db.execute<{name:string;currency:string;amount:string;months:number;market:string|null}>(sql`SELECT p.name,r.currency,r.amount::text,r.months,r.market FROM app.regional_prices r JOIN app.plans p ON p.code=r.plan_code WHERE r.active ORDER BY r.market NULLS LAST,r.currency LIMIT 6`)).rows;
  return prices.length?(locale==='am'?'የተዋቀሩ አንዳንድ የአሁን ዋጋዎች፦ ':'Some currently configured regional offers: ')+prices.map(row=>{
   const digits=new Intl.NumberFormat('en',{style:'currency',currency:row.currency}).resolvedOptions().maximumFractionDigits??2;
   const amount=new Intl.NumberFormat(locale==='am'?'am-ET':'en',{style:'currency',currency:row.currency}).format(Number(row.amount)/10**digits);
   return `${row.name}: ${amount} / ${row.months} ${locale==='am'?'ወር':'month(s)'}${row.market?' ('+row.market+')':''}`;
  }).join('; ')+(locale==='am'?'። የሚገኙ ዘዴዎችንና ትክክለኛ ዋጋውን በፕሪሚየም ገጽ ያረጋግጡ።':'. Check Premium for available methods and the offer that applies to you.') : '';
 }
 return '';
}
