import { Text,View } from 'react-native';
import { useLocale } from '../../lib/query/provider';
import type { Page } from '../../lib/api/pagination';
import { paginationMessages } from '../../i18n/pagination';
import { Action,useStyles } from './elements';

export function PageNavigation({data,pending,onPage}:{data?:Page<unknown>;pending:boolean;onPage:(page:number)=>void}) {
  const {locale}=useLocale(),styles=useStyles(),t=paginationMessages[locale];
  if(!data||data.total<=data.pageSize&&data.page===1)return null;
  const format=new Intl.NumberFormat(locale);
  return <View style={styles.stack}>
    <Text accessibilityLiveRegion="polite" style={styles.body}>{t.page} {format.format(data.page)} {t.of} {format.format(Math.max(1,Math.ceil(data.total/data.pageSize)))}</Text>
    <View style={styles.row}>
      <Action label={t.previous} outline disabled={pending||data.page<=1} onPress={()=>onPage(data.page-1)}/>
      <Action label={t.next} outline disabled={pending||!data.hasNext} onPress={()=>onPage(data.page+1)}/>
    </View>
  </View>;
}
