import { API_URL,auth } from './auth';
export async function api<T>(path:string,options?:RequestInit) {
 const headers=new Headers(options?.headers);const cookie=await auth.getCookie();
 if(cookie)headers.set('Cookie',cookie);
 headers.set('Origin','escholar://');if(options?.body)headers.set('Content-Type','application/json');
 const response=await fetch(`${API_URL}/api/v1${path}`,{...options,headers,credentials:'omit'});
 const result=await response.json().catch(()=>null);
 if(!response.ok)throw new Error(result?.error ?? `Request failed (${response.status}).`);
 return result as T;
}
