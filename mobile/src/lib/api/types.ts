export type Degree='bachelor'|'master'|'doctorate';
export type Listing={id:string;title:string;summary:string;providerName:string;country:string;deadline:string|null;
  degrees:Degree[];status:'open'|'closed'|'upcoming'|'check-source';funding:'full'|'partial'|'unknown';locale:string;
 officialUrl:string;applicationUrl:string|null;eligibility:string;fundingDetails:string};
export type Catalog={items:Listing[];hasNext:boolean};
export type Application={id:string;cycleId:string;title:string;officialUrl:string;notes:string;status:string;tasks:{id:string;title:string;complete:boolean}[]};
export type Guide={slug:string;title:string;locale:string;level:'free'|'premium'};
export type GuideDetail=Guide&{locked:boolean;steps:{key:string;title:string;instructions:string;field:string|null;example:string|null;url:string|null}[]};
export type Review={id:string;kind:string;status:string;feedback:string|null};
