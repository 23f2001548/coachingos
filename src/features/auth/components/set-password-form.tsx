'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';

import { Button, Field, FormMessage, inputClass } from '@/components/ui';
import { setPassword } from '../password-actions';

export function SetPasswordForm() {
  const t = useTranslations();
  const [state, action, pending] = useActionState(setPassword, null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label={t('auth.setPassword.password')} htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className={inputClass} />
      </Field>
      <Field label={t('auth.setPassword.confirm')} htmlFor="confirm">
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className={inputClass} />
      </Field>
      {state && !state.ok ? <FormMessage kind="error">{t(state.error)}</FormMessage> : null}
      <Button type="submit" disabled={pending}>
        {t('auth.setPassword.submit')}
      </Button>
    </form>
  );
}
