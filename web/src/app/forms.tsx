'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Password } from './door';
import { PlacePicker } from './place';
import { Err, call, relations, useAct, useApp, type MeData } from './ui';

/** Without `me` it is the sign-up form, with email and password on top. With `me` it changes saved details. */
export function ProfileForm({ me, start, done }: { me?: MeData; start: { lat: number; lng: number }; done: () => unknown }) {
  const { t } = useApp(), { busy, err, act, setErr } = useAct(), p = me?.profile, self = me?.people.find(x => x.relation === 'self');
  const [pin, setPin] = useState(p ? { lat: p.lat, lng: p.lng } : null);
  return <form noValidate onSubmit={e => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    if (!p && !f.get('consent')) return setErr(t('Please agree to the privacy notice to continue.', 'आगे बढ़ने के लिए गोपनीयता सूचना पर सहमति दें।'));
    if (!pin) return setErr(t('Please set your place on the map.', 'कृपया नक्शे पर अपनी जगह लगाएँ।'));
    act(async () => { await call(p ? '/api/me' : '/api/signup', p ? 'PUT' : 'POST', { ...(p ? {} : { email: f.get('email'), password: f.get('password') }), name: f.get('name'), mobile: f.get('mobile'), age: f.get('age') === '' ? undefined : Number(f.get('age')), address: f.get('address'), ...pin, consent: true }); await done(); });
  }}>
    {!p && <><label>{t('Email address', 'ईमेल पता')}<input name="email" type="email" autoComplete="username" autoFocus /></label><Password isNew label={t('Create a password', 'नया पासवर्ड बनाएँ')} /></>}
    <label>{t('Your full name', 'आपका पूरा नाम')}<input name="name" autoComplete="name" defaultValue={p?.name} maxLength={60} /></label>
    <div className="row" style={{ alignItems: 'start' }}>
      <label className="grow">{t('Mobile number', 'मोबाइल नंबर')}<input name="mobile" type="tel" autoComplete="tel-national" defaultValue={p?.mobile} maxLength={16} /></label>
      <label style={{ width: 110 }}>{t('Your age', 'आपकी उम्र')}<input name="age" type="number" inputMode="numeric" min={0} max={120} defaultValue={self?.age} /></label>
    </div>
    <label>{t('Home address', 'घर का पता')} <small>{t('We remember it for next time.', 'अगली बार के लिए याद रहेगा।')}</small><textarea name="address" autoComplete="street-address" defaultValue={p?.address} maxLength={300} /></label>
    <div className="label">{t('Your place on the map', 'नक्शे पर आपकी जगह')} <small className="hint">{t('So we can tell you when to leave.', 'ताकि हम बता सकें कब निकलना है।')}</small>
      <PlacePicker value={pin} start={start} onChange={setPin} /></div>
    {!p && <label className="check"><input type="checkbox" name="consent" /><span>{t('I agree that the clinic may store these details to manage my visits, and I may add my children as their parent or guardian. ', 'मैं सहमत हूँ कि क्लिनिक मेरी विज़िट के लिए यह जानकारी रखे, और मैं माता-पिता या अभिभावक के रूप में अपने बच्चों को जोड़ सकता/सकती हूँ। ')}<Link href="/privacy" target="_blank">{t('Privacy notice', 'गोपनीयता सूचना')}</Link></span></label>}
    <Err text={err} />
    <button className="btn wide" disabled={busy}>{busy ? t('Saving…', 'सेव हो रहा है…') : p ? t('Save changes', 'बदलाव सेव करें') : t('Sign up', 'साइन अप करें')}</button>
  </form>;
}

export function AddPerson({ done }: { done: (id: string) => void }) {
  const { t, lang } = useApp(), { busy, err, act } = useAct(), [open, set] = useState(false);
  if (!open) return <button type="button" className="btn alt sm" onClick={() => set(true)}>{t('Add a family member', 'परिवार का सदस्य जोड़ें')}</button>;
  return <form className="panel" noValidate onSubmit={e => {
    e.preventDefault(); e.stopPropagation(); const f = new FormData(e.currentTarget);
    act(async () => { const r = await call('/api/people', 'POST', { name: f.get('name'), age: f.get('age') === '' ? undefined : Number(f.get('age')), relation: f.get('relation') }); set(false); done(r.id); });
  }}>
    <h3 style={{ marginBottom: 12 }}>{t('Add a family member', 'परिवार का सदस्य जोड़ें')}</h3>
    <label>{t('Full name', 'पूरा नाम')}<input name="name" autoFocus maxLength={60} /></label>
    <div className="row" style={{ alignItems: 'start' }}><label style={{ width: 110 }}>{t('Age', 'उम्र')}<input name="age" type="number" inputMode="numeric" min={0} max={120} /></label>
      <label className="grow">{t('Who are they to you?', 'आपसे रिश्ता')}<select name="relation" defaultValue="child">{Object.entries(relations).filter(([k]) => k !== 'self').map(([k, v]) => <option key={k} value={k}>{v[lang === 'hi' ? 1 : 0]}</option>)}</select></label></div>
    <Err text={err} /><div className="row"><button className="btn sm" disabled={busy}>{t('Add', 'जोड़ें')}</button><button type="button" className="btn line sm" onClick={() => set(false)}>{t('Close', 'बंद करें')}</button></div>
  </form>;
}
