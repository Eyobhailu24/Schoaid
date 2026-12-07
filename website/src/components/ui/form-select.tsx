'use client';

import * as React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { siteMessages } from '@/i18n/site';

type OptionProps = { value: string; children?: React.ReactNode; disabled?: boolean };
type FormSelectProps = Pick<React.ComponentProps<typeof Select>, 'name' | 'form' | 'required' | 'disabled' | 'autoComplete' | 'dir'> &
  Pick<React.ComponentProps<typeof SelectTrigger>, 'id' | 'className' | 'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid'> & {
    children: React.ReactNode; value?: string; defaultValue?: string; onValueChange?: (value: string) => void;
  };
const emptyItem = '__schoaid_clear_selection__';

// Declarative options let server-rendered forms share the same themed select.
function FormSelectOption(_props: OptionProps) { return null; }
function optionsFrom(children: React.ReactNode): OptionProps[] {
  return React.Children.toArray(children).flatMap(child => {
    if (!React.isValidElement<OptionProps>(child)) return [];
    if (child.type === React.Fragment) return optionsFrom(child.props.children);
    return typeof child.props.value === 'string' ? [child.props] : [];
  });
}

function FormSelect({ children, value, defaultValue, onValueChange, name, form, required, disabled, autoComplete, dir, ...triggerProps }: FormSelectProps) {
  const options = optionsFrom(children);
  const initial = defaultValue ?? options[0]?.value ?? '';
  const [selected, setSelected] = React.useState(initial);
  const [invalid, setInvalid] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const errorId = React.useId();
  const logical = value ?? selected;
  React.useEffect(() => {
    const owner = form ? document.getElementById(form) : trigger.current?.closest('form');
    if (!(owner instanceof HTMLFormElement) || value !== undefined) return;
    const reset = () => { setSelected(initial); setInvalid(false); };
    owner.addEventListener('reset', reset);
    return () => owner.removeEventListener('reset', reset);
  }, [form, initial, value]);
  function change(next: string) { setSelected(next); setInvalid(false); onValueChange?.(next); }
  return <div data-slot="form-select" className="relative w-full">
    <Select disabled={disabled} dir={dir} value={logical || emptyItem} onValueChange={next => change(next === emptyItem ? '' : next)}>
      <SelectTrigger ref={trigger} {...triggerProps} aria-required={required} aria-invalid={invalid || triggerProps['aria-invalid']} aria-describedby={[triggerProps['aria-describedby'], invalid ? errorId : undefined].filter(Boolean).join(' ') || undefined}><SelectValue/></SelectTrigger>
      <SelectContent>{options.map(option => <SelectItem key={option.value} value={option.value || emptyItem} disabled={option.disabled}>{option.children ?? option.value}</SelectItem>)}</SelectContent>
    </Select>
    {/* Only this bridge owns the form name: empty values must remain empty, never the menu sentinel. */}
    {name && <select data-slot="form-select-value" name={name} form={form} required={required} disabled={disabled} autoComplete={autoComplete} value={logical} aria-hidden="true" tabIndex={-1} className="sr-only" onChange={event => change(event.target.value)} onInvalid={event => { event.preventDefault(); setInvalid(true); trigger.current?.focus(); }}>
      {options.map(option => <option key={option.value} value={option.value} disabled={option.disabled}>{typeof option.children === 'string' ? option.children : option.value}</option>)}
    </select>}
    {invalid && <p id={errorId} role="alert" className="mt-2 text-sm text-destructive">{siteMessages[typeof document !== 'undefined' && document.documentElement.lang === 'am' ? 'am' : 'en'].selectRequired}</p>}
  </div>;
}

export { FormSelect, FormSelectOption };
