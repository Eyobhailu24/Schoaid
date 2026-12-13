import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Action,
  Card,
  Field,
  Hero,
  Loading,
  Notice,
  useStyles,
} from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { useColors } from '../../theme/provider';
import { auth } from '../../lib/api/auth';
import { openHelpfulLink } from '../../lib/api/navigation';
import { assistantMessages } from '../../i18n/assistant';
import { askSchoaid, type ChatContext, type ChatMessage } from './api';
export function ChatScreen({ context = {} }: { context?: ChatContext }) {
  const { locale } = useLocale(),
    user = auth.useSession().data?.user.id;
  return <Conversation key={JSON.stringify([locale, user, context])} context={context} />;
}
function Conversation({ context }: { context: ChatContext }) {
  const { locale } = useLocale(),
    t = assistantMessages[locale],
    s = useStyles(),
    c = useColors(),
    insets = useSafeAreaInsets();
  const [question, setQuestion] = useState(''),
    [messages, setMessages] = useState<ChatMessage[]>([]),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const active = useRef<AbortController | null>(null),
    list = useRef<FlatList<ChatMessage>>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function send(text = question) {
    const q = text.trim();
    if (q.length < 3 || pending) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError('');
    setQuestion('');
    const history = messages.slice(-38);
    setMessages([...history, { role: 'user', text: q }]);
    try {
      const reply = await askSchoaid(q, locale, context, history, controller.signal);
      if (controller.signal.aborted) return;
      setMessages([
        ...history,
        { role: 'user', text: q },
        {
          role: 'assistant',
          text: reply.answer,
          sources: [
            ...new Map(
              [...(reply.actions ?? []), ...reply.sources].map((x) => [x.url, x]),
            ).values(),
          ],
        },
      ]);
    } catch (e) {
      if (!controller.signal.aborted) {
        setMessages(history);
        setQuestion(q);
        setError(e instanceof Error ? e.message : t.error);
      }
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={92}
    >
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        style={s.screen}
        contentContainerStyle={s.stack}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            <Hero title={t.title} body={t.intro} />
            {messages.length === 0 && (
              <Card>
                <Text style={s.body}>{t.welcome}</Text>
                {[t.starterAbout, t.starterPassword, t.starterFind, t.starterApply].map((x) => (
                  <Action key={x} label={x} outline onPress={() => void send(x)} />
                ))}
              </Card>
            )}
            {messages.length > 0 && (
              <Action
                label={t.newChat}
                outline
                disabled={pending}
                onPress={() => setMessages([])}
              />
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Card
            style={{
              alignSelf: item.role === 'user' ? 'flex-end' : 'stretch',
              maxWidth: item.role === 'user' ? '90%' : '100%',
              backgroundColor: item.role === 'user' ? c.soft : c.surface,
            }}
          >
            <Text style={s.accent}>{item.role === 'user' ? t.you : t.assistant}</Text>
            <Text selectable style={[s.body, { color: c.ink }]}>
              {item.text}
            </Text>
            {item.sources?.map((x) => (
              <Action
                key={x.url}
                label={x.title}
                outline
                icon="arrow-forward"
                onPress={() => void openHelpfulLink(x.url).catch(() => setError(t.error))}
              />
            ))}
          </Card>
        )}
        ListFooterComponent={
          pending ? (
            <View style={s.row}>
              <Loading />
              <Text accessibilityLiveRegion="polite" style={s.body}>
                {t.thinking}
              </Text>
            </View>
          ) : undefined
        }
      />
      <View style={[s.stack, { paddingTop: 12, paddingBottom: Math.max(insets.bottom, 14) }]}>
        <Notice error={error} />
        <Field
          accessibilityLabel={t.question}
          placeholder={t.placeholder}
          value={question}
          maxLength={400}
          onChangeText={setQuestion}
          multiline
          style={{ minHeight: 50, maxHeight: 128 }}
        />
        <Action
          label={t.send}
          icon="arrow-up"
          disabled={pending || question.trim().length < 3}
          onPress={() => void send()}
        />
        <Text style={[s.body, { fontSize: 12, lineHeight: 18 }]}>{t.privacy}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}
