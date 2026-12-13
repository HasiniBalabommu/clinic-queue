'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Desk } from '../desk/page';
import { Err, Loading, call, dayName, useAct, useApp, useLive, useOnly } from '../ui';

type Med = { name: string; dose: string; when: string; days: string };
const blank: Med = { name: '', dose: '', when: '', days: '' };

export default function Doctor() {
  const { t, errText } = useApp(), me = useOnly('doctor'), d = useLive<Desk>(me ? '/api/desk' : null, 8), [pick, setPick] = useState<string | null>(null), { busy, err, act } = useAct();
  if (!me || (!d.data && !d.err)) return <Loading />;
  const rows = d.data?.rows ?? [], cur = rows.find(r => r.status === 'with_doctor'), here = rows.filter(r => r.status === 'arrived'), done = rows.filter(r => r.status === 'done').reverse(), shown = pick ?? cur?.id ?? null;
  const next = () => act(async () => { await call('/api/desk', 'POST', { do: 'next', sessionId: d.data!.sessionId }); setPick(null); await d.load(); });
  return <main><h1>{me.staffName}</h1><Err text={err || (d.err ? errText(d.err) : '')} />
    <section className="now on-dark"><span className="n">{cur?.token ?? '–'}</span><div className="grow"><p>{t('With you now', 'अभी आपके पास')}</p><p className="who">{cur?.name ?? t('Nobody', 'कोई नहीं')}</p><p>{t(`${here.length} waiting at the clinic`, `${here.length} क्लिनिक में इंतज़ार में`)}</p></div><div className="row">{cur && <button className={here[0] ? 'btn alt' : 'btn slip'} disabled={busy} onClick={() => act(async () => { await call('/api/desk', 'POST', { do: 'finish', id: cur.id }); setPick(null); await d.load(); })}>{t('Visit over', 'विज़िट पूरी')}</button>}{(here[0] || !cur) && <button className="btn slip" disabled={busy || !d.data?.sessionId || !here.length} onClick={next}>{here[0] ? t(`Call token ${here[0].token}`, `टोकन ${here[0].token} बुलाएँ`) : t('Call next', 'अगला बुलाएँ')}</button>}</div></section>
    <div className="two"><div>{shown ? <Visit key={shown} id={shown} demo={me.demo} changed={d.load} /> : <p className="panel">{t('Call the next patient to see their details.', 'जानकारी देखने के लिए अगले मरीज़ को बुलाएँ।')}</p>}</div>
      <aside><h2>{t('Seen today', 'आज देखे')} ({done.length})</h2><ul className="list">{done.map(r => <li key={r.id} className="row apart"><span><b>{r.token}</b> · {r.name}</span><button className="btn line sm" aria-pressed={shown === r.id} onClick={() => setPick(r.id)}>{t('Open', 'खोलें')}</button></li>)}</ul>{pick && cur && pick !== cur.id && <button className="btn sm" onClick={() => setPick(null)}>{t('Back to current patient', 'मौजूदा मरीज़ पर लौटें')}</button>}</aside></div></main>;
}

function Visit({ id, demo, changed }: { id: string; demo: boolean; changed: () => Promise<void> }) {
  const { t, lang, errText } = useApp(), v = useLive<any>('/api/doctor?id=' + id, 0), { busy, err, act } = useAct(), filled = useRef(false);
  const [meds, setMeds] = useState<Med[]>([{ ...blank }]), [f, setF] = useState({ diagnosis: '', advice: '', followUp: '' }), [file, setFile] = useState<File | null>(null), [ok, setOk] = useState(false);
  const x = v.data;
  useEffect(() => { if (x?.rx && !filled.current) { filled.current = true; setMeds(x.rx.medicines.length ? x.rx.medicines : [{ ...blank }]); setF({ diagnosis: x.rx.diagnosis, advice: x.rx.advice, followUp: x.rx.followUp }); } }, [x]);
  if (v.err) return <Err text={errText(v.err)} />; if (!x) return <p className="soft">{t('Loading…', 'लोड हो रहा है…')}</p>;
  const med = (i: number, k: keyof Med, val: string) => setMeds(meds.map((m, j) => j === i ? { ...m, [k]: val } : m));
  const save = (finish: boolean) => act(async () => {
    setOk(false);
    const data = file ? await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(file); }) : null;
    await call('/api/doctor', 'POST', { appointmentId: id, ...f, medicines: meds.filter(m => m.name || m.dose || m.when || m.days), file: data, finish });
    setFile(null); setOk(true); await Promise.all([changed(), v.load()]);
  });
  const cols: [keyof Med, string, string][] = [['name', t('Medicine', 'दवा'), ''], ['dose', t('Dose', 'खुराक'), '500 mg'], ['when', t('When', 'कब'), t('After food, twice a day', 'खाने के बाद, दिन में दो बार')], ['days', t('How long', 'कितने दिन'), t('5 days', '5 दिन')]];
  return <section><h2>{x.name}, {x.age} · {t('token', 'टोकन')} {x.token}</h2><p className="panel"><span className="soft">{t('Reason for visit', 'आने का कारण')}</span><br /><b>{x.reason}</b></p>
    <form noValidate onSubmit={e => { e.preventDefault(); save(x.status === 'with_doctor'); }}>
      <h2>{t('Prescription', 'पर्ची')}</h2>
      <label>{t('Diagnosis', 'जाँच का नतीजा')}<input value={f.diagnosis} maxLength={500} onChange={e => setF({ ...f, diagnosis: e.target.value })} /></label>
      {meds.map((m, i) => <div className="med" key={i}>{cols.map(([k, l, ph]) => <label key={k}>{l}<input value={m[k]} placeholder={ph} maxLength={k === 'name' ? 100 : 60} onChange={e => med(i, k, e.target.value)} /></label>)}<button type="button" className="btn line sm" style={{ padding: 0, minHeight: 48 }} aria-label={t(`Remove medicine ${i + 1}`, `दवा ${i + 1} हटाएँ`)} onClick={() => setMeds(meds.length > 1 ? meds.filter((_, j) => j !== i) : [{ ...blank }])}>×</button></div>)}
      <button type="button" className="btn alt sm" style={{ marginBottom: 18 }} disabled={meds.length >= 20} onClick={() => setMeds([...meds, { ...blank }])}>{t('Add medicine', 'दवा जोड़ें')}</button>
      <label>{t('Advice', 'सलाह')}<textarea value={f.advice} maxLength={2000} onChange={e => setF({ ...f, advice: e.target.value })} /></label>
      <label>{t('Come back', 'फिर कब आएँ')}<input value={f.followUp} maxLength={100} placeholder={t('After 5 days', '5 दिन बाद')} onChange={e => setF({ ...f, followUp: e.target.value })} /></label>
      {demo ? <p className="hint">{t('On the real site you can also attach a photo or PDF of a signed prescription.', 'असली साइट पर हस्ताक्षर वाली पर्ची की फ़ोटो या PDF भी जोड़ सकते हैं।')}</p> : <label>{t('Signed prescription, photo or PDF', 'हस्ताक्षर वाली पर्ची, फ़ोटो या PDF')} <small>{x.rx?.hasFile ? t('One is saved. A new one replaces it.', 'एक सेव है। नई उसकी जगह लेगी।') : t('Up to 3 MB', '3 MB तक')}</small><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>}
      <Err text={err} />{ok && <p className="ok" role="status">{t('Saved. The patient can see it now.', 'सेव हो गया। मरीज़ अब देख सकते हैं।')}</p>}
      <div className="row"><button className="btn" disabled={busy}>{x.status === 'with_doctor' ? t('Save and finish visit', 'सेव करें और विज़िट पूरी करें') : t('Save changes', 'बदलाव सेव करें')}</button>{x.status === 'with_doctor' && <button type="button" className="btn alt" disabled={busy} onClick={() => save(false)}>{t('Save only', 'सिर्फ़ सेव करें')}</button>}</div></form>
    {x.past.length > 0 && <><h2 style={{ marginTop: 36 }}>{t('Earlier visits', 'पिछली विज़िट')}</h2><ul className="list">{x.past.map((h: any, i: number) => <li key={i} className="row apart"><span><b>{dayName(h.day, lang)}</b> · {h.reason}{h.diagnosis && ` · ${h.diagnosis}`}</span>{h.rxId && <Link target="_blank" className="btn line sm" href={'/rx/' + h.rxId}>{t('Open prescription', 'पर्ची खोलें')}</Link>}</li>)}</ul></>}
  </section>;
}
