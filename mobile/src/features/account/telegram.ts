import { CryptoDigestAlgorithm,digestStringAsync,getRandomBytesAsync } from 'expo-crypto';
import { openAuthSessionAsync } from 'expo-web-browser';
import { SITE_URL,auth } from '../../lib/api/auth';
import type { Locale } from '../../i18n/labels';

export async function signInTelegram(locale:Locale) {
 const bytes=await getRandomBytesAsync(32);
 const verifier=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
 const challenge=await digestStringAsync(CryptoDigestAlgorithm.SHA256,verifier);
 const redirect='escholar://telegram-complete';
 const start=new URL('/api/auth/telegram/start',SITE_URL);
 start.search=new URLSearchParams({locale,native:challenge}).toString();
 const result=await openAuthSessionAsync(start.href,redirect);
 if(result.type!=='success')return {};
 const arrival=new URL(result.url);
 const code=arrival.searchParams.get('code');
 if(arrival.protocol!=='escholar:'||arrival.host!=='telegram-complete'||!code)throw new Error('Restart Telegram sign-in.');
 const exchange=await auth.$fetch('/telegram/exchange',{method:'POST',body:{code,verifier},headers:{origin:'escholar://'}});
 if (!exchange.error) auth.$store.notify('$sessionSignal');
 return exchange;
}
