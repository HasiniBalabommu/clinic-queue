'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DemoButton, Err, call, homeFor, useAct, useApp } from '../ui';

export default function Login() {
  const { t, me, refresh } = useApp(), router = useRouter(), { busy, err, act, setErr } = useAct();
  const [email, setEmail] = useState(''), [sent, setSent] = useState(false), [test, setTest] = useState(''), [wait, setWait] = useState(0);
  useEffect(() => { if (me) router.replace(homeFor(me)); }, [me, router]);
  useEffect(() => { if (wait) { const i = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(i); } }, [wait]);
  const send = () => act(async () => {
    const e = email.trim().toLowerCase();
    await call('/api/auth/email-otp/send-verification-otp', 'POST', { email: e, type: 'sign-in' }); setSent(true); setWait(30);
    fetch('/api/dev/code?email=' + encodeURIComponent(e)).then(r => r.ok ? r.json() : null).then(d => setTest(d?.code || '')).catch(() => {});
  });
  return <main className="narrow">
    <h1>{t('Log in or sign up', 'लॉगिन या साइन अप')}</h1>
    {!sent ? <form noValidate onSubmit={e => { e.preventDefault(); send(); }}>
      <p>{t('New or returning, start with your email. We send a 6-digit code, so there is no password to remember.', 'नए हों या पुराने, अपने ईमेल से शुरू करें। हम 6 अंकों का कोड भेजेंगे, पासवर्ड की ज़रूरत नहीं।')}</p>
      <label>{t('Email address', 'ईमेल पता')}<input type="email" name="email" autoComplete="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} /></label>
      <Err text={err} /><button className="btn wide" disabled={busy}>{busy ? t('Sending…', 'भेज रहे हैं…') : t('Send me a code', 'कोड भेजें')}</button>
    </form> : <form noValidate onSubmit={e => {
      e.preventDefault(); const otp = String(new FormData(e.currentTarget).get('code')).replace(/\D/g, '');
      if (otp.length !== 6) return setErr(t('Enter the 6-digit code.', '6 अंकों का कोड डालें।'));
      act(async () => { await call('/api/auth/sign-in/email-otp', 'POST', { email: email.trim().toLowerCase(), otp }); router.replace(homeFor(await refresh())); });
    }}>
      <p>{t('We sent a code to ', 'कोड भेजा गया: ')}<b>{email}</b>. {t('It works for 5 minutes. Check your spam folder too.', 'यह 5 मिनट चलेगा। स्पैम फ़ोल्डर भी देखें।')}</p>
      {test && <p className="ok">{t('Test mode on this PC. Your code is', 'इस PC पर टेस्ट मोड। आपका कोड है')} <b>{test}</b></p>}
      <label>{t('6-digit code', '6 अंकों का कोड')}<input name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={8} style={{ fontSize: 28, letterSpacing: 8 }} /></label>
      <Err text={err} /><button className="btn wide" disabled={busy}>{busy ? t('Checking…', 'जाँच रहे हैं…') : t('Continue', 'आगे बढ़ें')}</button>
      <div className="row apart" style={{ marginTop: 14 }}><button type="button" className="btn line sm" onClick={() => { setSent(false); setErr(''); }}>{t('Change email', 'ईमेल बदलें')}</button><button type="button" className="btn line sm" disabled={busy || wait > 0} onClick={send}>{wait ? t(`New code in ${wait}s`, `नया कोड ${wait} सेकंड में`) : t('Send a new code', 'नया कोड भेजें')}</button></div>
    </form>}
    <div className="panel" style={{ marginTop: 36 }}><h3>{t('Just looking?', 'सिर्फ़ देखना है?')}</h3><p>{t('See it as a patient, receptionist, doctor or clinic owner. No signup needed.', 'मरीज़, रिसेप्शन, डॉक्टर या मालिक की तरह देखें। साइन अप ज़रूरी नहीं।')}</p><DemoButton as="patient" className="btn slip sm">{t('Try the demo', 'डेमो देखें')}</DemoButton></div>
  </main>;
}
