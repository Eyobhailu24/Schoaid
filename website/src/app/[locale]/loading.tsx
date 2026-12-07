import { Skeleton } from '@/components/ui/skeleton';
export default function Loading() {
 return <div className="shell grid gap-5 py-8" aria-busy="true"><Skeleton className="h-36 rounded-3xl bg-secondary"/>
  <div className="grid gap-4 md:grid-cols-3">{[0,1,2].map(key=><Skeleton key={key} className="h-56 rounded-2xl bg-secondary"/>)}</div>
 </div>;
}
