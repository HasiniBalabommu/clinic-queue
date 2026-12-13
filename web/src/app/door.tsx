'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DemoButton, Err, call, homeFor, useAct, useApp, type MeData } from './ui';

/** Log in and sign up, with one door for patients and one for the clinic. Both prove the email with a code. */
export function Door({ who, isNew = false }: { who: 'patient' | 'clinic'; isNew?: boolean }) {
  const { t, me, refresh } = useApp(), router = useRouter(), { busy, err, act, setErr } = useAct(), clinic = who === 'clinic';
  const [email, setEmail] = useState(''), [sent, setSent] = useState(false), [test, setTest] = useState(''), [wait, setWait] = useState(0);
  useEffect(() => { const go = (m: MeData) => clinic && !m.role ? '/clinic/join' : homeFor(m); if (me) router.replace(go(me)); }, [me, router, clinic]);
  useEffect(() => { if (wait) { const i = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(i); } }, [wait]);
  const send = () => act(async () => {
    const e = email.trim().toLowerCase();
    await call('/api/auth/email-otp/send-verification-otp', 'POST', { email: e, type: 'sign-in' }); setSent(true); setWait(30);
    fetch('/api/dev/code?email=' + encodeURIComponent(e)).then(r => r.ok ? r.json() : null).then(d => setTest(d?.code || '')).catch(() => {});
  });
  const base = clinic ? '/clinic' : '';
  return <main className="narrow">
    <h1>{clinic ? (isNew ? t('Clinic sign-up', 'क्लिनिक साइन अप') : t('Clinic login', 'क्लिनिक लॉगिन')) : isNew ? t('Patient sign-up', 'मरीज़ साइन अप') : t('Patient login', 'मरीज़ लॉगिन')}</h1>
    <nav className="tabs" aria-label={t('Log in or sign up', 'लॉगिन या साइन अप')}><Link href={base + '/login'} aria-current={isNew ? undefined : 'page'}>{t('Log in', 'लॉगिन')}</Link><Link href={base + '/signup'} aria-current={isNew ? 'page' : undefined}>{t('Sign up', 'साइन अप')}</Link></nav>
    {!sent ? <form noValidate onSubmit={e => { e.preventDefault(); send(); }}>
      <p>{clinic ? (isNew ? t('For reception and doctors. First confirm your email, then tell us your job. The clinic owner approves you before you can see any patient.', 'रिसेप्शन और डॉक्टर के लिए। पहले ईमेल की पुष्टि करें, फिर अपना काम बताएँ। मरीज़ों की जानकारी दिखने से पहले क्लिनिक मालिक आपको मंज़ूरी देंगे।') : t('For reception, doctors and the clinic owner. We send a 6-digit code to your work email.', 'रिसेप्शन, डॉक्टर और क्लिनिक मालिक के लिए। हम आपके काम के ईमेल पर 6 अंकों का कोड भेजेंगे।'))
        : isNew ? t('Any email works. We send a 6-digit code, then ask a few details once.', 'कोई भी ईमेल चलेगा। हम 6 अंकों का कोड भेजेंगे, फिर एक बार कुछ जानकारी पूछेंगे।') : t('We send a 6-digit code to your email, so there is no password to remember.', 'हम आपके ईमेल पर 6 अंकों का कोड भेजेंगे, पासवर्ड की ज़रूरत नहीं।')}</p>
      <label>{t('Email address', 'ईमेल पता')}<input type="email" name="email" autoComplete="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} /></label>
      <Err text={err} /><button className="btn wide" disabled={busy}>{busy ? t('Sending…', 'भेज रहे हैं…') : t('Send me a code', 'कोड भेजें')}</button>
    </form> : <form noValidate onSubmit={e => {
      e.preventDefault(); const otp = String(new FormData(e.currentTarget).get('code')).replace(/\D/g, '');
      if (otp.length !== 6) return setErr(t('Enter the 6-digit code.', '6 अंकों का कोड डालें।'));
      act(async () => { await call('/api/auth/sign-in/email-otp', 'POST', { email: email.trim().toLowerCase(), otp }); await refresh(); });
    }}>
      <p>{t('We sent a code to ', 'कोड भेजा गया: ')}<b>{email}</b>. {t('It works for 5 minutes. Check your spam folder too.', 'यह 5 मिनट चलेगा। स्पैम फ़ोल्डर भी देखें।')}</p>
      {test && <p className="ok">{t('Test mode on this PC. Your code is', 'इस PC पर टेस्ट मोड। आपका कोड है')} <b>{test}</b></p>}
      <label>{t('6-digit code', '6 अंकों का कोड')}<input name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={8} style={{ fontSize: 28, letterSpacing: 8 }} /></label>
      <Err text={err} /><button className="btn wide" disabled={busy}>{busy ? t('Checking…', 'जाँच रहे हैं…') : t('Continue', 'आगे बढ़ें')}</button>
      <div className="row apart" style={{ marginTop: 14 }}><button type="button" className="btn line sm" onClick={() => { setSent(false); setErr(''); }}>{t('Change email', 'ईमेल बदलें')}</button><button type="button" className="btn line sm" disabled={busy || wait > 0} onClick={send}>{wait ? t(`New code in ${wait}s`, `नया कोड ${wait} सेकंड में`) : t('Send a new code', 'नया कोड भेजें')}</button></div>
    </form>}
    <p style={{ marginTop: 28 }}>{clinic ? <Link href="/login">{t('I am a patient', 'मैं मरीज़ हूँ')}</Link> : <Link href="/clinic/login">{t('I work at the clinic', 'मैं क्लिनिक में काम करता/करती हूँ')}</Link>}</p>
    <div className="panel"><h2>{t('Just looking?', 'सिर्फ़ देखना है?')}</h2><p>{t('See it as a patient, receptionist, doctor or clinic owner. No signup needed.', 'मरीज़, रिसेप्शन, डॉक्टर या मालिक की तरह देखें। साइन अप ज़रूरी नहीं।')}</p><DemoButton as={clinic ? 'reception' : 'patient'} className="btn slip sm">{t('Try the demo', 'डेमो देखें')}</DemoButton></div>
  </main>;
}
