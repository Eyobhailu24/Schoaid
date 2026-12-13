import { api } from '../../lib/api/client';
export type ChatMessage = {
  role: 'user' | 'assistant';
  text: string;
  sources?: { title: string; url: string }[];
};
export type ChatContext = { page?: string; roadmap?: { applicationId: string; stepId: string } };
export function askSchoaid(
  question: string,
  locale: 'en' | 'am',
  context: ChatContext,
  history: ChatMessage[],
  signal: AbortSignal,
) {
  return api<{
    answer: string;
    sources: { title: string; url: string }[];
    actions?: { title: string; url: string }[];
  }>('/help/chat', {
    method: 'POST',
    signal,
    body: JSON.stringify({
      question,
      locale,
      context: {
        ...context,
        history: history.slice(-8).map((x) => ({ role: x.role, text: x.text.slice(0, 1800) })),
      },
    }),
  });
}
