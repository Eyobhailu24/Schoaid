import { router } from 'expo-router';
import { Text } from 'react-native';
import { Action, Card, Hero, Screen, useStyles } from '../components/ui/elements';
import { useLocale } from '../lib/query/provider';
import { common } from '../i18n/common';
export default function About() {
  const { locale, t } = useLocale(),
    m = common[locale],
    s = useStyles();
  return (
    <Screen>
      <Hero title={m.about} body={m.welcome} />
      <Card>
        <Text style={s.body}>{m.welcomeBody}</Text>
        <Text style={s.body}>{t.intro}</Text>
        <Action label={t.discover} onPress={() => router.push('/')} />
        <Action label={m.help} outline onPress={() => router.push('/ask')} />
      </Card>
    </Screen>
  );
}
