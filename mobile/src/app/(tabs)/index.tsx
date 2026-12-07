import { useEffect,useState } from 'react';
import { FlatList,Text,View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Action,Field,Hero,Loading,useStyles } from '../../components/ui/elements';
import { ListingCard } from '../../features/catalog/components/listing-card';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import type { Catalog,Listing } from '../../lib/api/types';

export default function Discover(){
 const styles=useStyles();
 const {locale,t}=useLocale();const [search,setSearch]=useState('');const [term,setTerm]=useState('');const [status,setStatus]=useState<Listing['status']|''>('');const [filters,showFilters]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>setTerm(search.trim()),250);return ()=>clearTimeout(timer);},[search]);
 const listings=useInfiniteQuery({queryKey:['catalog',locale,term,status],initialPageParam:1,
  queryFn:({pageParam,signal})=>api<Catalog>(`/scholarships?locale=${locale}&page=${pageParam}&q=${encodeURIComponent(term)}${status?'&status='+status:''}`,{signal}),
  getNextPageParam:(page,_,last)=>page.hasNext?last+1:undefined});
 const items=listings.data?.pages.flatMap(page=>page.items)??[];
 return <FlatList data={items} keyExtractor={item=>item.id} style={styles.screen} contentContainerStyle={styles.stack}
  keyboardShouldPersistTaps="handled" renderItem={({item})=><ListingCard item={item}/>}
  ListHeaderComponent={<View style={{gap:12}}><Hero title={t.title} body={t.intro}/>
   <Field accessibilityLabel={t.search} value={search} onChangeText={setSearch} placeholder={t.search} returnKeyType="search" maxLength={100}/>
   <Action label={t.filters} onPress={()=>showFilters(!filters)} outline/>
   {filters&&<View style={styles.row}>{([ '', 'open','upcoming','closed','check-source'] as const).map(value=>
    <Action key={value} label={value?t.status[value]:t.all} outline={value!==status} onPress={()=>setStatus(value)}/>)}</View>}
  </View>}
  onEndReached={()=>{if(listings.hasNextPage&&!listings.isFetchingNextPage)void listings.fetchNextPage();}} onEndReachedThreshold={0.35}
  ListEmptyComponent={listings.isPending?<Loading/>:listings.isError?<Action label={t.error} onPress={()=>void listings.refetch()}/>:<Text style={styles.body}>{t.empty}</Text>}
  ListFooterComponent={listings.isFetchingNextPage?<Loading/>:undefined}/>;
}
