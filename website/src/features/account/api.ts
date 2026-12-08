import { api } from '@/lib/api/client';
import { authClient } from '@/lib/api/auth';
import type { Locale } from '@/i18n/messages';

export type StudyProfile={locale:Locale;timeZone:string;residence:string|null;education:string|null;citizenships:string[];
  targets:string[];fields:string[];tests:{code:string;score:number;takenOn:string|null}[];reminders:boolean};

export type AccountDetails={id:string;name:string;email:string;emailVerified:boolean;hasPassword:boolean;passwordEnabled:boolean;emailEnabled:boolean;providers:string[]};
export type AccountSession={id:string;current:boolean;createdAt:string;updatedAt:string;expiresAt:string;userAgent:string|null;ipAddress:string|null};
export class AccountActionError extends Error {
  constructor(message:string,public code?:string,public status?:number){super(message);}
}
function checked(result:{error?:{message?:string;code?:string;status?:number}|null}){
  if(result.error)throw new AccountActionError(result.error.message??'The request could not be completed.',result.error.code,result.error.status);
}
export const getAccountDetails=(signal?:AbortSignal)=>api<AccountDetails>('/account/settings',{signal});
export const getAccountSessions=(signal?:AbortSignal)=>api<AccountSession[]>('/account/sessions',{signal});
export async function saveAccountName(name:string){checked(await authClient.updateUser({name}));}
export async function changeAccountEmail(newEmail:string,callbackURL:string){checked(await authClient.changeEmail({newEmail,callbackURL}));}
export async function verifyAccountEmail(email:string,callbackURL:string){checked(await authClient.sendVerificationEmail({email,callbackURL}));}
export async function changeAccountPassword(currentPassword:string,newPassword:string){checked(await authClient.changePassword({currentPassword,newPassword,revokeOtherSessions:true}));}
export async function requestAccountPassword(email:string,redirectTo:string){checked(await authClient.requestPasswordReset({email,redirectTo}));}
export const revokeAccountSession=(id:string)=>api('/account/sessions/'+encodeURIComponent(id),{method:'DELETE'});
export const revokeOtherAccountSessions=()=>api('/account/sessions/revoke-others',{method:'POST'});
export const saveStudyDetails=(value:Pick<StudyProfile,'residence'|'education'|'citizenships'|'targets'|'fields'|'tests'>)=>api('/profile/study',{method:'PATCH',body:JSON.stringify(value)});
export const saveProfilePreferences=(value:Pick<StudyProfile,'locale'|'timeZone'|'reminders'>)=>api('/profile/preferences',{method:'PATCH',body:JSON.stringify(value)});
