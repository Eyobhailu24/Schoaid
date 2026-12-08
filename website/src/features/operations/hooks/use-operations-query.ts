'use client';
import { useQuery } from '@tanstack/react-query';
import { useAdminAccount } from '@/components/admin-navigation';
import { api } from '@/lib/api/client';
export function useOperationsQuery<T>(path:string,initial:T,refetchInterval:number|false=30000) {
 const actor=useAdminAccount();
 const query=useQuery({queryKey:['operations',actor.id,path],queryFn:({signal})=>api<T>(path,{signal}),initialData:initial,staleTime:15000,refetchInterval});
 return {...query,data:query.data??initial};
}
