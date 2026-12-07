import { notFound } from 'next/navigation';
import type { Locale } from './messages';

export function requireLocale(language: string): Locale {
  if (language !== 'en' && language !== 'am') notFound();
  return language;
}
