'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';

import { Button, Field, FormMessage, inputClass } from '@/components/ui';
import { requestOtp, signInWithPassword, verifyOtp } from '../actions';

type Tab = 'password' | 'otp';

export function LoginForms() {
  const t = useTranslations('auth.login');
  const [tab, setTab] = useState<Tab>('password');

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-control bg-raised p-1">
        {(['password', 'otp'] as const).map((value) => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`min-h-10 rounded-[4px] text-sm font-medium transition-colors duration-150 ease-out md:min-h-8 ${
              tab === value ? 'bg-surface text-fg shadow-sm' : 'text-fg-2 hover:text-fg'
            }`}
          >
            {value === 'password' ? t('tabPassword') : t('tabOtp')}
          </button>
        ))}
      </div>
      {tab === 'password' ? <PasswordForm /> : <OtpForm />}
    </div>
  );
}

function IdentifierField({ defaultValue }: { defaultValue?: string }) {
  const t = useTranslations('auth.login');
  return (
    <Field label={t('identifier')} htmlFor="identifier">
      <input
        id="identifier"
        name="identifier"
        type="text"
        inputMode="email"
        autoComplete="username"
        required
        defaultValue={defaultValue}
        className={inputClass}
      />
    </Field>
  );
}

function PasswordForm() {
  const t = useTranslations();
  const [state, action, pending] = useActionState(signInWithPassword, null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <IdentifierField defaultValue={state?.values?.identifier} />
      <Field label={t('auth.login.password')} htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      {state && !state.ok ? <FormMessage kind="error">{t(state.error)}</FormMessage> : null}
      <Button type="submit" disabled={pending}>
        {t('auth.login.submit')}
      </Button>
    </form>
  );
}

function OtpForm() {
  const t = useTranslations();
  const [requested, request, requesting] = useActionState(requestOtp, null);
  const [verified, verify, verifying] = useActionState(verifyOtp, null);
  const identifier = requested?.ok ? requested.values?.identifier : undefined;

  if (!identifier) {
    return (
      <form action={request} className="flex flex-col gap-4">
        <IdentifierField defaultValue={requested?.values?.identifier} />
        {requested && !requested.ok ? <FormMessage kind="error">{t(requested.error)}</FormMessage> : null}
        <Button type="submit" disabled={requesting}>
          {t('auth.login.sendCode')}
        </Button>
      </form>
    );
  }

  return (
    <form action={verify} className="flex flex-col gap-4">
      <FormMessage kind="success">{t('auth.login.codeSent', { identifier })}</FormMessage>
      <input type="hidden" name="identifier" value={identifier} />
      <Field label={t('auth.login.code')} htmlFor="token">
        <input
          id="token"
          name="token"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          className={inputClass}
        />
      </Field>
      {verified && !verified.ok ? <FormMessage kind="error">{t(verified.error)}</FormMessage> : null}
      <Button type="submit" disabled={verifying}>
        {t('auth.login.verify')}
      </Button>
    </form>
  );
}
