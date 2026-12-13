'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Err, Loading, Sure, call, homeFor, useAct, useApp, useOnly } from '../../ui';

/** Someone at the clinic door who is not staff yet: they ask to join here, and wait here until the owner says yes. */
export default function Join() {
  const { t, refresh } = useApp(), me = useOnly('user'), router = useRouter(), { busy, err, act } = useAct(), waiting = me?.request === 'pending';
  useEffect(() => { if (me?.role) router.replace(homeFor(me)); }, [me, router]);
  useEffect(() => { if (!waiting) return; const i = setInterval(refresh, 15_000); return () => clearInterval(i); }, [waiting, refresh]);
  if (!me || me.role) return <Loading />;
  if (waiting) return <main className="narrow"><h1>{t('Waiting for approval', 'मंज़ूरी का इंतज़ार')}</h1>
    <p className="ok" role="status">{t('Your request has been sent to the clinic owner.', 'आपका अनुरोध क्लिनिक मालिक को भेज दिया गया है।')}</p>
    <p>{t('Please tell the owner. They approve it in Clinic settings. This page opens your work screen by itself after that.', 'कृपया मालिक को बताएँ। वे क्लिनिक सेटिंग में मंज़ूरी देंगे। उसके बाद आपकी काम की स्क्रीन अपने आप खुलेगी।')}</p>
    <p className="soft">{me.email}</p><Err text={err} />
    <Sure disabled={busy} ask={t('Yes, take it back', 'हाँ, वापस लें')} onYes={() => act(async () => { await call('/api/staff-request', 'DELETE', {}); await refresh(); })}>{t('Take back my request', 'अनुरोध वापस लें')}</Sure></main>;
  if (me.request) return <main className="narrow"><h1>{t('Your access is switched off', 'आपकी पहुँच बंद है')}</h1><p>{t('Please ask the clinic owner to switch it on again.', 'कृपया क्लिनिक मालिक से इसे फिर चालू करने को कहें।')}</p></main>;
  if (me.profile) return <main className="narrow"><h1>{t('This is a patient account', 'यह मरीज़ का खाता है')}</h1>
    <p>{t('Clinic work needs a separate email, so your own health details stay apart from your job. Log out, then sign up at the clinic door with your work email.', 'क्लिनिक के काम के लिए अलग ईमेल चाहिए, ताकि आपकी सेहत की जानकारी काम से अलग रहे। लॉग आउट करें, फिर काम के ईमेल से क्लिनिक साइन अप करें।')}</p>
    <p className="soft">{me.email}</p><Link className="btn" href="/home">{t('Go to my patient page', 'मेरे मरीज़ पेज पर जाएँ')}</Link></main>;
  return <main className="narrow"><h1>{t('Ask to join the clinic', 'क्लिनिक से जुड़ने का अनुरोध')}</h1>
    <p>{t(`You are asking to work at ${me.clinic.name}. The owner must approve you first.`, `आप ${me.clinic.name} में काम करने का अनुरोध कर रहे हैं। पहले मालिक की मंज़ूरी ज़रूरी है।`)}</p>
    <form noValidate onSubmit={e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); act(async () => { await call('/api/staff-request', 'POST', f); await refresh(); }); }}>
      <label>{t('Your full name', 'आपका पूरा नाम')}<input name="name" autoComplete="name" maxLength={60} /></label>
      <label>{t('Your job', 'आपका काम')}<select name="role" defaultValue="reception"><option value="reception">{t('Reception', 'रिसेप्शन')}</option><option value="doctor">{t('Doctor', 'डॉक्टर')}</option></select></label>
      <label>{t('Doctor registration number', 'डॉक्टर पंजीकरण संख्या')} <small>{t('Doctors only', 'सिर्फ़ डॉक्टर')}</small><input name="regNo" maxLength={40} autoComplete="off" /></label>
      <Err text={err} /><button className="btn wide" disabled={busy}>{t('Send request', 'अनुरोध भेजें')}</button></form>
    <p style={{ marginTop: 28 }}><Link href="/welcome">{t('I am a patient', 'मैं मरीज़ हूँ')}</Link></p></main>;
}
