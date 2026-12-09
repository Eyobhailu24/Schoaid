import { PageNavigation } from '../../components/ui/page-navigation';
import { usePagedList } from '../../lib/query/use-paged-list';
import { router } from 'expo-router';
import { Text } from 'react-native';
import { Action,Card,Loading,Screen,useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import type { Guide } from '../../lib/api/types';
export default function Guides(){
 const styles=useStyles();
 const {locale,t}=useLocale();
 const guides=usePagedList<Guide>(['guides',locale],`/guides?locale=${locale}`);
 return <Screen scrollKey={guides.page}>{guides.isPending?<Loading/>:guides.isError?<Action label={t.error} onPress={()=>void guides.refetch()}/>:
   guides.data.items.length===0?<Text style={styles.body}>{t.empty}</Text>:guides.data.items.map(item=><Card key={item.slug}>
   <Text style={styles.accent}>{item.level==='premium'?t.premium:t.free}</Text><Text style={styles.title}>{item.title}</Text>
   <Action label={t.more} outline onPress={()=>router.push({pathname:'/guide/[slug]',params:{slug:item.slug}})}/></Card>)}<PageNavigation data={guides.data} pending={guides.isFetching} onPage={guides.setPage}/></Screen>;
}
