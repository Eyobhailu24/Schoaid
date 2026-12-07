import { FlatList,Text } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Action,Loading,Screen,useStyles } from '../../components/ui/elements';
import { ListingCard } from '../../features/catalog/components/listing-card';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import { auth } from '../../lib/api/auth';
import type { Listing } from '../../lib/api/types';
export default function Saved(){
 const styles=useStyles();
 const {locale,t}=useLocale();const session=auth.useSession();const user=session.data?.user.id;
 const saved=useQuery({queryKey:['account',user,'saved',locale],queryFn:({signal})=>api<Listing[]>(`/saved?locale=${locale}`,{signal}),enabled:!!user});
 if(session.isPending)return <Screen><Loading/></Screen>;
 if(!user)return <Screen><Action label={t.signIn} onPress={()=>router.navigate('/account')}/></Screen>;
 return <FlatList style={styles.screen} contentContainerStyle={styles.stack} data={saved.data??[]} keyExtractor={item=>item.id}
   renderItem={({item})=><ListingCard item={item}/>} ListEmptyComponent={saved.isPending?<Loading/>:saved.isError?<Action label={t.error} onPress={()=>void saved.refetch()}/>:<Text style={styles.body}>{t.empty}</Text>}/>;
}
