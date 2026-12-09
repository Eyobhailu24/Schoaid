import { z } from 'zod';
export const destination=z.enum(['home','discover','sign-in','password-reset','profile','security','study','preferences','sessions','saved','applications','guides','reviews','pricing','billing','support','help']);
export type Destination=z.infer<typeof destination>;
export type Viewer='guest'|'student'|'staff';
const actionLabels={
 en:{home:'Open home',discover:'Explore scholarships','sign-in':'Open sign in','password-reset':'Reset a forgotten password',profile:'Open account details',security:'Open password settings',study:'Open study profile',preferences:'Open preferences',sessions:'Review signed-in devices',saved:'Open saved scholarships',applications:'Open my applications',guides:'Read guides',reviews:'Open document reviews',pricing:'View Premium plans',billing:'Open Billing',support:'Contact Support',help:'Open Help'},
 am:{home:'መነሻ ክፈት',discover:'ስኮላርሺፖችን ፈልግ','sign-in':'መግቢያ ክፈት','password-reset':'የተረሳ የይለፍ ቃል መልስ',profile:'የመለያ ዝርዝሮች ክፈት',security:'የይለፍ ቃል ቅንብሮች ክፈት',study:'የትምህርት መገለጫ ክፈት',preferences:'ምርጫዎች ክፈት',sessions:'የገቡ መሣሪያዎችን መልከት',saved:'የተቀመጡ ስኮላርሺፖችን ክፈት',applications:'የእኔ ማመልከቻዎች ክፈት',guides:'መመሪያዎችን አንብብ',reviews:'የሰነድ ግምገማ ክፈት',pricing:'የፕሪሚየም እቅዶችን መልከት',billing:'ክፍያ ክፈት',support:'ድጋፍ አነጋግር',help:'እርዳታ ክፈት'},
};
export function destinationLabel(key:Destination,locale:'en'|'am'){return actionLabels[locale][key];}
export function destinationUrl(key:Destination,locale:string,viewer:Viewer='guest') {
 const profile=viewer==='staff'?'admin/profile':'profile';
 const paths:Record<Destination,string>={home:'',discover:'#scholarships','sign-in':'/sign-in','password-reset':'/forgot-password',profile:`/${profile}/account`,security:`/${profile}/security`,study:'/profile/study',preferences:'/profile/preferences',sessions:`/${profile}/sessions`,saved:'/saved',applications:'/applications',guides:'/guides',reviews:'/reviews',pricing:'/pricing',billing:'/billing',support:'/support',help:'/help'};
 return '/'+locale+paths[key];
}
