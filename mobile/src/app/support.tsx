import { Text } from 'react-native';
import { router } from 'expo-router';
import { RecordList } from '../components/ui/record-list';
import { Action, Card, useStyles } from '../components/ui/elements';
import { useLocale } from '../lib/query/provider';
import { common } from '../i18n/common';
import { openHelpfulLink } from '../lib/api/navigation';
import { SITE_URL } from '../lib/api/auth';
import * as WebBrowser from 'expo-web-browser';
type Article = { slug: string; title: string; answer: string };
export default function Support() {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles();
  return (
    <RecordList<Article>
      title={t.support}
      privateData={false}
      path={'/help/articles?locale=' + locale}
      idOf={(x) => x.slug}
      header={
        <Card>
          <Action label={t.help} icon="chatbubble-outline" onPress={() => router.push('/ask')} />
          {(['about', 'terms', 'privacy', 'refunds'] as const).map((x) => (
            <Action
              key={x}
              label={t[x]}
              outline
              onPress={() =>
                x === 'about'
                  ? router.push('/about')
                  : void openHelpfulLink(SITE_URL + '/' + locale + '/' + x)
              }
            />
          ))}
          <Action
            label={t.contact}
            icon="open-outline"
            outline
            onPress={() => void WebBrowser.openBrowserAsync(SITE_URL + '/' + locale + '/support')}
          />
        </Card>
      }
      renderItem={(x) => (
        <Card>
          <Text style={s.label}>{x.title}</Text>
          <Text style={s.body}>{x.answer}</Text>
        </Card>
      )}
    />
  );
}
