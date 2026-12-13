'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { DemoButton, Err, call, homeFor, useAct, useApp } from './ui';

/** A password box with a button to see what was typed. */
export function Password({ name = 'password', label, isNew }: { name?: string; label: string; isNew?: boolean }) {
  const { t } = useApp(), [show, set] = useState(false), id = useId();
  return <div className="label"><label htmlFor={id} style={{ margin: 0 }}>{label}{isNew && <> <small>{t('At least 8 characters.', 'कम से कम 8 अक्षर।')}</small></>}</label>
    <span className="pass"><input id={id} name={name} type={show ? 'text' : 'password'} autoComplete={isNew ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} maxLength={128} /><button type="button" aria-label={(show ? t('Hide', 'छिपाएँ') : t('Show', 'दिखाएँ')) + ': ' + label} onClick={() => set(!show)}>{show ? t('Hide', 'छिपाएँ') : t('Show', 'दिखाएँ')}</button></span></div>;
}
/** Sends someone who is already logged in to their own page. */
export function useGoHome() {
  const { me } = useApp(), router = useRouter();
  useEffect(() => { if (me) router.replace(homeFor(me)); }, [me, router]);
}
export function PatientTabs({ now }: { now: 'login' | 'signup' }) {
  const { t } = useApp();
  return <nav className="tabs" aria-label={t('Log in or sign up', 'लॉगिन या साइन अप')}><Link href="/login" aria-current={now === 'login' ? 'page' : undefined}>{t('Log in', 'लॉगिन')}</Link><Link href="/signup" aria-current={now === 'signup' ? 'page' : undefined}>{t('Sign up', 'साइन अप')}</Link></nav>;
}
/** Patients log in with their email, clinic staff with the username they were given. */
export function Login({ clinic }: { clinic?: boolean }) {
  const { t, refresh } = useApp(), { busy, err, act, setErr } = useAct(); useGoHome();
  const off = t('This login has been switched off. Please ask the clinic owner.', 'यह लॉगिन बंद कर दिया गया है। कृपया क्लिनिक मालिक से पूछें।');
  const forgot: ReactNode = clinic ? t('Forgot it? The clinic owner can give you a new password.', 'भूल गए? क्लिनिक मालिक आपको नया पासवर्ड दे सकते हैं।') : t('Forgot your password? Ask the clinic. After checking who you are, they can give you a new one.', 'पासवर्ड भूल गए? क्लिनिक से कहें। पहचान जाँचकर वे नया पासवर्ड दे सकते हैं।');
  return <main className="narrow">
    <h1>{clinic ? t('Clinic login', 'क्लिनिक लॉगिन') : t('Patient login', 'मरीज़ लॉगिन')}</h1>
    {clinic ? <p>{t('For reception, doctors and the clinic owner.', 'रिसेप्शन, डॉक्टर और क्लिनिक मालिक के लिए।')}</p> : <PatientTabs now="login" />}
    <form noValidate onSubmit={e => {
      e.preventDefault(); const f = new FormData(e.currentTarget), who = String(f.get('who')).trim().toLowerCase(), password = String(f.get('password'));
      if (!who || !password) return setErr(clinic ? t('Enter your username and password.', 'यूज़रनेम और पासवर्ड डालें।') : t('Enter your email and password.', 'ईमेल और पासवर्ड डालें।'));
      act(async () => { await call('/api/auth/sign-in/email', 'POST', { email: clinic ? who + '@clinic.invalid' : who, password }); return refresh(); }).then(ok => { if (ok === null) setErr(off); });
    }}>
      {clinic ? <label>{t('Username', 'यूज़रनेम')}<input name="who" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus maxLength={30} /></label> : <label>{t('Email address', 'ईमेल पता')}<input name="who" type="email" autoComplete="username" autoFocus /></label>}
      <Password label={t('Password', 'पासवर्ड')} />
      <Err text={err} /><button className="btn wide" disabled={busy}>{busy ? t('Checking…', 'जाँच रहे हैं…') : t('Log in', 'लॉगिन')}</button>
      <p className="hint" style={{ marginTop: 14 }}>{forgot}</p>
    </form>
    <p>{clinic ? <Link href="/login">{t('I am a patient', 'मैं मरीज़ हूँ')}</Link> : <Link href="/clinic/login">{t('I work at the clinic', 'मैं क्लिनिक में काम करता/करती हूँ')}</Link>}</p>
    <div className="panel"><h2>{t('Just looking?', 'सिर्फ़ देखना है?')}</h2><p>{t('See it as a patient, receptionist, doctor or clinic owner. No signup needed.', 'मरीज़, रिसेप्शन, डॉक्टर या मालिक की तरह देखें। साइन अप ज़रूरी नहीं।')}</p><DemoButton as={clinic ? 'reception' : 'patient'} className="btn slip sm">{t('Try the demo', 'डेमो देखें')}</DemoButton></div>
  </main>;
}
