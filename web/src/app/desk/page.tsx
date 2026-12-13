'use client';
import { useState } from 'react';
import { waitText } from '@/lib/words';
import { Err, Loading, Sure, call, dayName, minClock, useAct, useApp, useLive, useOnly } from '../ui';

type Row = { id: string; token: number; status: string; name: string; age: number; mobile: string | null; walkIn: boolean; here: boolean; travel: number | null; startedAt: string | null; wait: number };
export type Desk = { day: string; sessions: { fromMin: number; toMin: number }[]; picked: number | null; sessionId: string | null; delay: number; started: boolean; rows: Row[] };

export function Numbers({ rows }: { rows: Row[] }) {
  const { t } = useApp(), n = (s: string) => rows.filter(r => r.status === s).length;
  return <dl className="facts">{([[t('At the clinic', 'क्लिनिक में'), n('arrived')], [t('Not confirmed yet', 'पुष्टि बाकी'), n('booked')], [t('Seen', 'दिखाया'), n('done')], [t('No-shows', 'नहीं आए'), n('no_show')]] as [string, number][]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>;
}
export default function DeskPage() {
  const { t, lang, errText } = useApp(), me = useOnly('staff'), [from, setFrom] = useState<number | null>(null);
  const d = useLive<Desk>(me ? '/api/desk' + (from === null ? '' : '?from=' + from) : null, 8), { busy, err, act } = useAct(), [last, setLast] = useState('');
  if (!me || (!d.data && !d.err)) return <Loading />;
  const x = d.data, rows = x?.rows ?? [], of = (...s: string[]) => rows.filter(r => s.includes(r.status));
  const cur = of('with_doctor')[0], here = of('arrived'), said = of('booked').filter(r => r.here), coming = of('booked').filter(r => !r.here), past = of('done', 'no_show').reverse();
  const go = (b: object) => act(async () => { try { return await call('/api/desk', 'POST', b); } finally { await d.load(); } });
  const line = (r: Row) => [`${r.age} ${t('years', 'साल')}`, r.mobile && '+91 ' + r.mobile, r.walkIn && t('walk-in', 'सीधे आए')].filter(Boolean).join(' · ');
  return <main>
    <div className="row apart" style={{ marginBottom: 16 }}><h1 style={{ margin: 0 }}>{t('Reception', 'रिसेप्शन')}</h1>
      {x && x.sessions.length > 0 && <label style={{ margin: 0 }}><span className="hint">{dayName(x.day, lang)}</span><select value={x.picked ?? ''} onChange={e => setFrom(Number(e.target.value))}>{x.sessions.map(s => <option key={s.fromMin} value={s.fromMin}>{minClock(s.fromMin, lang)} – {minClock(s.toMin, lang)}</option>)}</select></label>}</div>
    <Err text={err || (d.err ? errText(d.err) : '')} />
    {x && !x.sessions.length && <p className="panel">{t('The clinic is closed today.', 'क्लिनिक आज बंद है।')}</p>}
    {x?.sessionId && <section className="now on-dark" aria-label={t('With the doctor', 'डॉक्टर के पास')}><span className="n">{cur?.token ?? '–'}</span><div className="grow"><p>{t('With the doctor', 'डॉक्टर के पास')}</p><p className="who">{cur?.name ?? t('Nobody', 'कोई नहीं')}</p>{cur && here[0] && <p>{t('Calling the next token also ends this visit.', 'अगला टोकन बुलाने पर यह विज़िट भी पूरी हो जाएगी।')}</p>}</div>
      <div className="row">{cur && <button className="btn alt" disabled={busy} onClick={() => go({ do: 'send_back', id: cur.id })}>{t('Undo call', 'वापस भेजें')}</button>}{cur && <button className={here[0] ? 'btn alt' : 'btn slip'} disabled={busy} onClick={() => go({ do: 'finish', id: cur.id })}>{t('Visit over', 'विज़िट पूरी')}</button>}{(here[0] || !cur) && <button className="btn slip" disabled={busy || !here.length} onClick={() => go({ do: 'next', sessionId: x.sessionId })}>{here[0] ? t(`Call token ${here[0].token}`, `टोकन ${here[0].token} बुलाएँ`) : t('Call next', 'अगला बुलाएँ')}</button>}</div></section>}
    {x?.sessionId && <Numbers rows={rows} />}
    <div className="two"><div>
      {said.length > 0 && <section className="panel"><h2>{t('Say they are here', 'कहते हैं कि आ गए हैं')} ({said.length})</h2><p>{t('Check that you can see them, then confirm.', 'देख लें कि वे सामने हैं, फिर पुष्टि करें।')}</p>
        <ul className="list q">{said.map(r => <li key={r.id}><span className="t">{r.token}</span><div><p className="who">{r.name}</p><p>{line(r)}</p></div><div className="row"><button className="btn sm" disabled={busy} onClick={() => go({ do: 'arrive', id: r.id })}>{t('Confirm arrival', 'आने की पुष्टि')}</button><button className="btn line sm" disabled={busy} onClick={() => go({ do: 'not_here', id: r.id })}>{t('Not here', 'यहाँ नहीं')}</button></div></li>)}</ul></section>}
      <section style={{ marginBottom: 34 }}><h2>{t('At the clinic', 'क्लिनिक में')} ({here.length})</h2>{!here.length && <p className="soft">{t('Confirm patients when they come in. Only confirmed patients can be called.', 'मरीज़ आएँ तो पुष्टि करें। पुष्टि के बाद ही उन्हें बुलाया जा सकता है।')}</p>}
        <ul className="list q">{here.map(r => <li key={r.id} className="arrived"><span className="t">{r.token}</span><div><p className="who">{r.name}</p><p>{line(r)} · {t('about', 'लगभग')} {waitText(r.wait, lang)}</p></div><div className="row"><button className="btn alt sm" disabled={busy} onClick={() => go({ do: 'next', sessionId: x!.sessionId, id: r.id })}>{t('Call now', 'अभी बुलाएँ')}</button><button className="btn line sm" disabled={busy} onClick={() => go({ do: 'not_here', id: r.id })}>{t('Not here', 'यहाँ नहीं')}</button></div></li>)}</ul></section>
      <section style={{ marginBottom: 34 }}><h2>{t('Booked, not here yet', 'बुक है, अभी नहीं आए')} ({coming.length})</h2>
        <ul className="list q">{coming.map(r => <li key={r.id}><span className="t">{r.token}</span><div><p className="who">{r.name}</p><p>{line(r)}{r.travel !== null && ` · ${waitText(r.travel, lang)} ${t('away', 'दूर')}`}</p></div><div className="row"><button className="btn sm" disabled={busy} onClick={() => go({ do: 'arrive', id: r.id })}>{t('Confirm arrival', 'आने की पुष्टि')}</button><Sure disabled={busy} ask={t('Yes, no-show', 'हाँ, नहीं आए')} onYes={() => go({ do: 'no_show', id: r.id })}>{t('No-show', 'नहीं आए')}</Sure></div></li>)}</ul></section>
      {past.length > 0 && <details><summary><b>{t('Finished', 'पूरे हुए')} ({past.length})</b></summary><ul className="list q">{past.map(r => <li key={r.id}><span className="t">{r.token}</span><div><p className="who">{r.name}</p><p>{r.status === 'done' ? t('Visit over', 'विज़िट पूरी') : t('No-show', 'नहीं आए')}</p></div>{r.status === 'no_show' && <button className="btn line sm" disabled={busy} onClick={() => go({ do: 'restore', id: r.id })}>{t('Bring back', 'वापस लाएँ')}</button>}</li>)}</ul></details>}
    </div><aside>
      <form className="panel" noValidate onSubmit={e => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); setLast(''); go({ do: 'walk_in', name: f.get('name'), age: f.get('age') === '' ? undefined : Number(f.get('age')), reason: f.get('reason') }).then(ok => { if (ok) { setLast(String(f.get('name'))); el.reset(); } }); }}>
        <h2>{t('Walk-in patient', 'सीधे आए मरीज़')}</h2><label>{t('Full name', 'पूरा नाम')}<input name="name" maxLength={60} autoComplete="off" /></label><label>{t('Age', 'उम्र')}<input name="age" type="number" inputMode="numeric" min={0} max={120} /></label><label>{t('Reason for visit', 'आने का कारण')}<input name="reason" maxLength={300} autoComplete="off" /></label>
        <button className="btn wide" disabled={busy}>{t('Give token', 'टोकन दें')}</button>{last && <p className="hint" role="status" style={{ marginTop: 10 }}>{t(`${last} is in the queue.`, `${last} कतार में हैं।`)}</p>}</form>
      {x?.sessionId && <form className="panel" key={x.delay} onSubmit={e => { e.preventDefault(); go({ do: 'delay', sessionId: x.sessionId, minutes: Number(new FormData(e.currentTarget).get('m')) }); }}><h2>{t('Doctor is late', 'डॉक्टर को देर है')}</h2><label>{t('Tell waiting patients', 'इंतज़ार करने वालों को बताएँ')}<select name="m" defaultValue={x.delay}>{[...new Set([0, 10, 15, 20, 30, 45, 60, 90, x.delay])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{m ? waitText(m, lang) : t('On time', 'समय पर')}</option>)}</select></label><button className="btn alt sm" disabled={busy}>{t('Update', 'अपडेट करें')}</button></form>}
    </aside></div>
  </main>;
}
