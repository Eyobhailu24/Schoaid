'use client';
import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { getAccountDetails,type AccountDetails } from '../api';

export function useAccountSettings(initial:AccountDetails){
  return useQuery({queryKey:['account-settings',initial.id],queryFn:({signal})=>getAccountDetails(signal),initialData:initial,staleTime:30000});
}
export function useAccountAction(userId:string){
  const client=useQueryClient(),router=useRouter();
  return useMutation({gcTime:0,mutationFn:(task:()=>Promise<unknown>)=>task(),onSuccess:async()=>{
    await Promise.all([client.invalidateQueries({queryKey:['account']}),client.invalidateQueries({queryKey:['account-settings',userId]}),client.invalidateQueries({queryKey:['account-sessions',userId]})]);
    router.refresh();
  }});
}
