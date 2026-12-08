import type { Degree, Funding } from '@/lib/api/types';

export type Translation = { title: string; summary: string; fundingDetails: string; eligibility: string };
export type DraftInput = {
  slug?: string; providerName: string; country: string; cycle: string; funding: Funding; degrees: Degree[];
  officialUrl: string; applicationUrl?: string; opensOn?: string; deadline?: string; closed: boolean;
  eligibilityRules?: { citizenships?:string[];education?:string[];english?:{test:string;score:number} };
  en: Translation; am?: Translation;
};
export type EditorialItem = Omit<DraftInput, 'en' | 'am'> & {
  id: string; slug:string; revision:number; pending?:DraftInput|null; state: 'draft' | 'published' | 'archived'; translations: { en: Translation; am?: Translation };
};
export type Role = { code: string; name: string; description: string; permissions: string[] };
export type AccessCatalog = {
  roles: Role[]; templates: Role[];
  permissions: { code: string; area: string; label: string; description: string }[];
};
