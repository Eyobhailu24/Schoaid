import { getRequestConfig } from 'next-intl/server';
import { messages } from './messages';

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = (await requestLocale) === 'am' ? 'am' : 'en';
  return { locale, messages: messages[locale], timeZone: 'Africa/Addis_Ababa' };
});
