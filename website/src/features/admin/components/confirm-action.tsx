'use client';
import { AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogTitle,AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/messages';
import { adminUi } from '../ui-messages';
export function ConfirmAction({ locale, label, onConfirm, disabled, description }: {
    locale: Locale;
    label: string;
    onConfirm: () => void;
    disabled?: boolean;
    description?: string;
}) {
    const t = adminUi[locale];
    return <AlertDialog><AlertDialogTrigger asChild><Button type="button" variant="outline" disabled={disabled}>{label}</Button></AlertDialogTrigger><AlertDialogContent>
  <AlertDialogTitle className="text-lg font-semibold">{label}</AlertDialogTitle><AlertDialogDescription className="text-sm text-muted-foreground">{description ?? t.confirmDescription}</AlertDialogDescription>
  <div className="flex justify-end gap-2"><AlertDialogCancel>{t.cancel}</AlertDialogCancel><AlertDialogAction onClick={onConfirm}>{t.confirm}</AlertDialogAction></div>
 </AlertDialogContent></AlertDialog>;
}
