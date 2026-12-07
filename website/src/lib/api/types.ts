export type Funding = 'full' | 'partial' | 'unknown';
export type Degree = 'bachelor' | 'master' | 'doctorate';
export type ListingStatus = 'open' | 'closed' | 'upcoming' | 'check-source';

export type Listing = {
  id: string; slug: string; title: string; summary: string; providerName: string;
  country: string; cycle: string; funding: Funding; degrees: Degree[]; locale: string;
  fundingDetails: string; eligibility: string; officialUrl: string; applicationUrl: string | null;
  deadline: string | null; opensOn: string | null; verifiedOn: string | null; status: ListingStatus;
};

export type CatalogPage = { items: Listing[]; page: number; hasNext: boolean };
export type Account = { id: string; name: string; email: string; staff: boolean; catalog: boolean; edit: boolean; publish: boolean; roles: boolean; payments: boolean; reviews: boolean; paymentEvidence:boolean; paymentDecision:boolean; reviewFiles:boolean; reviewRespond:boolean; support:boolean; plans:boolean; refunds:boolean };
export type Application = {
  id: string; cycleId: string; status: string; notes:string; snapshot:Record<string,unknown>; guideRevisionId:string|null; title: string; officialUrl: string;
  tasks: { id: string; key: string; title: string; complete: boolean }[];
};
