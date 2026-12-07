import { router } from 'expo-router';
import { Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Action,Card,Loading,Screen,useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import type { Guide } from '../../lib/api/types';
export default function Guides(){
 const styles=useStyles();
 const {locale,t}=useLocale();
 const guides=useQuery({queryKey:['guides',locale],queryFn:({signal})=>api<Guide[]>(`/guides?locale=${locale}`,{signal})});
 return <Screen>{guides.isPending?<Loading/>:guides.isError?<Action label={t.error} onPress={()=>void guides.refetch()}/>:
   guides.data.length===0?<Text style={styles.body}>{t.empty}</Text>:guides.data.map(item=><Card key={item.slug}>
   <Text style={styles.accent}>{item.level==='premium'?t.premium:t.free}</Text><Text style={styles.title}>{item.title}</Text>
   <Action label={t.more} outline onPress={()=>router.push({pathname:'/guide/[slug]',params:{slug:item.slug}})}/></Card>)}</Screen>;
}
