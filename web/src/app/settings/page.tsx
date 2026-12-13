'use client';
import { useState } from 'react';
import { Password } from '../door';
import { PlacePicker } from '../place';
import { Err, Loading, Sure, call, useAct, useApp, useLive, useOnly } from '../ui';

const DAYS: [string, string][] = [['Sun', 'रवि'], ['Mon', 'सोम'], ['Tue', 'मंगल'], ['Wed', 'बुध'], ['Thu', 'गुरु'], ['Fri', 'शुक्र'], ['Sat', 'शनि']];
export default function ClinicSettings() {
  const { t, errText } = useApp(), me = useOnly('admin'), d = useLive<any>(me ? '/api/admin' : null, 0);
  if (d.err) return <main><Err text={errText(d.err)} /></main>; if (!me || !d.data) return <Loading />;
  return <main><h1>{t('Clinic settings', 'क्लिनिक सेटिंग')}</h1><div className="two"><Settings c={d.data.clinic} saved={d.load} /><div><Staff d={d.data} load={d.load} />{!d.data.demo && <PatientPassword />}</div></div></main>;
}
function Settings({ c, saved }: { c: any; saved: () => void }) {
  const { t, lang, refresh } = useApp(), { busy, err, act } = useAct(), [hours, setH] = useState<any[]>(c.hours), [pin, setPin] = useState({ lat: c.lat, lng: c.lng }), [ok, setOk] = useState(false);
  const up = (i: number, p: object) => setH(hours.map((h, j) => j === i ? { ...h, ...p } : h));
  const num = (k: string, l: string, hint: string) => <label>{l} <small>{hint}</small><input name={k} type="number" inputMode="numeric" defaultValue={c[k]} /></label>;
  return <form noValidate onSubmit={e => { e.preventDefault(); setOk(false); const f = new FormData(e.currentTarget), g = (k: string) => Number(f.get(k)); act(async () => { await call('/api/admin', 'PUT', { name: f.get('name'), address: f.get('address'), phone: f.get('phone'), email: String(f.get('email')).trim(), ...pin, hours, avgMinutes: g('avgMinutes'), alertAhead: g('alertAhead'), bufferMinutes: g('bufferMinutes'), maxTokens: g('maxTokens') }); setOk(true); await refresh(); saved(); }); }}>
    <h2>{t('Details and hours', 'जानकारी और समय')}</h2>
    <label>{t('Clinic name', 'क्लिनिक का नाम')}<input name="name" defaultValue={c.name} /></label><label>{t('Address', 'पता')}<input name="address" defaultValue={c.address} /></label><label>{t('Phone', 'फ़ोन')}<input name="phone" type="tel" defaultValue={c.phone} /></label><label>{t('Contact email', 'संपर्क ईमेल')}<input name="email" type="email" defaultValue={c.email} /></label>
    <div className="label">{t('Place on the map', 'नक्शे पर जगह')}<PlacePicker value={pin} start={pin} onChange={setPin} /></div>
    <fieldset><legend>{t('Sessions', 'सेशन')}</legend>{hours.map((h, i) => <div className="pick" key={i} style={{ cursor: 'auto' }}><div className="days">{DAYS.map((n, w) => <label key={w}><input type="checkbox" checked={h.days.includes(w)} onChange={e => up(i, { days: e.target.checked ? [...h.days, w].sort() : h.days.filter((z: number) => z !== w) })} /><span>{n[lang === 'hi' ? 1 : 0]}</span></label>)}</div>
      <div className="row"><input aria-label={t('From', 'से')} type="time" style={{ width: 140 }} value={h.from} onChange={e => up(i, { from: e.target.value })} /><span>{t('to', 'से')}</span><input aria-label={t('To', 'तक')} type="time" style={{ width: 140 }} value={h.to} onChange={e => up(i, { to: e.target.value })} /><button type="button" className="btn line sm" onClick={() => setH(hours.filter((_, j) => j !== i))}>{t('Remove', 'हटाएँ')}</button></div></div>)}
      <button type="button" className="btn alt sm" onClick={() => setH([...hours, { days: [1, 2, 3, 4, 5, 6], from: '10:00', to: '13:00' }])}>{t('Add a session', 'सेशन जोड़ें')}</button></fieldset>
    {num('avgMinutes', t('Minutes per visit', 'एक विज़िट के मिनट'), t('A starting guess. Real visits correct it.', 'शुरुआती अंदाज़ा। असली विज़िट से ठीक होता है।'))}
    {num('alertAhead', t('Tell patients to leave when this many are ahead', 'इतने लोग आगे हों तो निकलने को कहें'), t('Far patients are told earlier.', 'दूर वालों को पहले बताया जाता है।'))}
    {num('bufferMinutes', t('Extra minutes to arrive early', 'जल्दी पहुँचने के लिए अतिरिक्त मिनट'), '')}{num('maxTokens', t('Most tokens in one session', 'एक सेशन में अधिकतम टोकन'), '')}
    <Err text={err} />{ok && <p className="ok" role="status">{t('Saved.', 'सेव हो गया।')}</p>}<button className="btn" disabled={busy}>{t('Save settings', 'सेटिंग सेव करें')}</button></form>;
}
function Staff({ d, load }: { d: any; load: () => Promise<void> }) {
  const { t } = useApp(), { busy, err, act } = useAct(), [open, setOpen] = useState(''), [ok, setOk] = useState(''), role: Record<string, string> = { admin: t('Clinic owner', 'क्लिनिक मालिक'), reception: t('Reception', 'रिसेप्शन'), doctor: t('Doctor', 'डॉक्टर') };
  const change = (body: object) => act(async () => { await call('/api/admin/staff', 'PATCH', body); await load(); });
  return <section><h2>{t('Staff logins', 'स्टाफ़ लॉगिन')}</h2>{ok && <p className="ok" role="status">{ok}</p>}<ul className="list">{d.staff.map((s: any) => <li key={s.id}><div className="row apart"><span><b>{s.name}</b> · {role[s.role]}{!s.active && ` · ${t('no access', 'पहुँच बंद')}`}<br /><span className="hint" style={{ overflowWrap: 'anywhere' }}>{d.demo ? t('demo login', 'डेमो लॉगिन') : <>{t('Username: ', 'यूज़रनेम: ')}{s.username}</>}</span></span>
      {!d.demo && <span className="row"><button className="btn line sm" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? '' : s.id)}>{t('New password', 'नया पासवर्ड')}</button>{s.id !== d.me && (s.active ? <Sure disabled={busy} ask={t('Yes, stop access', 'हाँ, पहुँच बंद करें')} onYes={() => change({ id: s.id, active: false })}>{t('Stop access', 'पहुँच बंद करें')}</Sure> : <button className="btn line sm" disabled={busy} onClick={() => change({ id: s.id, active: true })}>{t('Give access', 'पहुँच दें')}</button>)}</span>}</div>
      {open === s.id && <form className="panel" style={{ margin: '12px 0 0' }} noValidate onSubmit={e => { e.preventDefault(); const password = new FormData(e.currentTarget).get('password'); setOk(''); act(async () => { await call('/api/admin/staff', 'PATCH', { id: s.id, password }); if (s.id === d.me) { location.href = '/clinic/login'; return; } setOpen(''); setOk(t(`${s.name} has a new password.`, `${s.name} का पासवर्ड बदल गया।`)); }); }}>
        <Password isNew label={t(`New password for ${s.name}`, `${s.name} का नया पासवर्ड`)} /><p className="hint">{t('This login is logged out on every device.', 'यह लॉगिन हर डिवाइस से लॉग आउट हो जाएगा।')}</p><button className="btn sm" disabled={busy}>{t('Save password', 'पासवर्ड सेव करें')}</button></form>}</li>)}</ul><Err text={err} />
    {d.demo ? <p className="hint">{t('Adding staff is switched off in the demo.', 'डेमो में स्टाफ़ जोड़ना बंद है।')}</p> : <form className="panel" noValidate onSubmit={e => { e.preventDefault(); const el = e.currentTarget, f = Object.fromEntries(new FormData(el)); act(async () => { await call('/api/admin/staff', 'POST', f); el.reset(); await load(); }); }}><h3>{t('Add staff', 'स्टाफ़ जोड़ें')}</h3><p className="hint">{t('You choose the username and password, then give them to this person.', 'यूज़रनेम और पासवर्ड आप चुनें, फिर उस व्यक्ति को दें।')}</p>
      <label>{t('Name', 'नाम')}<input name="name" autoComplete="off" /></label><label>{t('Username', 'यूज़रनेम')}<input name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30} /></label><Password isNew label={t('Password', 'पासवर्ड')} /><label>{t('Job', 'काम')}<select name="role" defaultValue="reception">{Object.entries(role).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label>{t('Doctor registration number', 'डॉक्टर पंजीकरण संख्या')} <small>{t('Doctors only', 'सिर्फ़ डॉक्टर')}</small><input name="regNo" autoComplete="off" /></label><button className="btn sm" disabled={busy}>{t('Add', 'जोड़ें')}</button></form>}</section>;
}
function PatientPassword() {
  const { t } = useApp(), { busy, err, act } = useAct(), [got, setGot] = useState('');
  return <form className="panel" noValidate onSubmit={e => { e.preventDefault(); const email = new FormData(e.currentTarget).get('email'); setGot(''); act(async () => { setGot((await call('/api/admin/patient-password', 'POST', { email })).password); }); }}>
    <h3>{t('A patient forgot their password', 'मरीज़ पासवर्ड भूल गए')}</h3><p className="hint">{t('First make sure it is really them, for example with a photo ID. Their old password stops working, and this is recorded.', 'पहले पक्का करें कि वही व्यक्ति हैं, जैसे फ़ोटो पहचान पत्र से। पुराना पासवर्ड बंद हो जाएगा और इसका रिकॉर्ड रहेगा।')}</p>
    <label>{t("Patient's email", 'मरीज़ का ईमेल')}<input name="email" type="email" autoComplete="off" /></label><Err text={err} />
    {got && <p className="ok" role="status">{t('New password: ', 'नया पासवर्ड: ')}<b className="code">{got}</b><br />{t('It is shown only once. Ask them to change it on their Account page.', 'यह सिर्फ़ एक बार दिखेगा। उनसे खाता पेज पर इसे बदलने को कहें।')}</p>}
    <button className="btn sm" disabled={busy}>{t('Make a new password', 'नया पासवर्ड बनाएँ')}</button></form>;
}
