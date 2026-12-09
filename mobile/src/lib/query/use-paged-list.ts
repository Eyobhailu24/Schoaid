import { useState } from 'react';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Page } from '../api/pagination';

export function usePagedList<T>(key:QueryKey,path:string,enabled=true) {
  const scope=JSON.stringify(key);
  const [selection,setSelection]=useState({scope,page:1});
  const page=selection.scope===scope?selection.page:1;
  const query=useQuery({queryKey:[...key,'page',page],enabled,staleTime:15000,
    queryFn:({signal})=>api<Page<T>>(path+(path.includes('?')?'&':'?')+'page='+page,{signal})});
  return {...query,page,setPage:(next:number)=>setSelection({scope,page:next})};
}
