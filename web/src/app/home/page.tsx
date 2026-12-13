'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { alertText, waitText } from '@/lib/words';
import { PushSwitch } from '../push';
import { Err, Loading, Sure, call, clock, dayName, minClock, useAct, useApp, useLive, useOnly } from '../ui';

type Mine = { id: string; token: number; name: string; status: string; here: boolean; ahead: number; passed: boolean; wait: number; turnAt: number; travel: number; leaveAt: number; reason: string };
type Queue = { sessionId: string; day: string; fromMin: number; toMin: number; delay: number; started: boolean; isToday: boolean; current: number | null; board: { token: number; status: string; mine: boolean }[]; mine: Mine[] };
type Past = { id: string; token: number; name: string; day: string; status: string; rx: string | null };
type Note = { id: string; kind: string; data: any; at: string; readAt: string | null };

export default function Home() {
  const { t, lang, refresh, errText } = useApp(), me = useOnly('patient'), on = Boolean(me);
  const q = useLive<Queue[]>(on ? '/api/bookings' : null), n = useLive<Note[]>(on ? '/api/alerts' : null), v = useLive<Past[]>(on ? '/api/visits' : null, 15), { act, err, busy } = useAct();
  const seen = useRef<Set<string> | null>(null), [toast, setToast] = useState<Note | null>(null);
  useEffect(() => {
    if (!n.data) return;
    const fresh = seen.current && n.data.find(x => !seen.current!.has(x.id));
    seen.current = new Set(n.data.map(x => x.id));
    if (fresh) { setToast(fresh); refresh(); try { navigator.vibrate?.([200, 100, 200]); } catch {} }
  }, [n.data, refresh]);
  if (!me || (!q.data && !q.err)) return <Loading />;
  const isToday = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10), over = (v.data ?? []).filter(x => x.status === 'done' && x.day === isToday);
  const msg = toast && alertText(toast.kind, toast.data, lang);
  return <main>
    <div className="row apart" style={{ marginBottom: 18 }}><h1 style={{ margin: 0 }}>{t(`Hello, ${me.profile!.name.split(' ')[0]}`, `नमस्ते, ${me.profile!.name.split(' ')[0]}`)}</h1><Link className="btn" href="/book">{t('Book a visit', 'विज़िट बुक करें')}</Link></div>
    <Err text={err || (q.err ? errText(q.err) : '')} />
    {q.data && <PushSwitch quiet />}
    {q.data?.length === 0 && <div className="panel"><h2>{t('No open tokens', 'कोई चालू टोकन नहीं')}</h2><p>{t('Book a visit and your place in the queue will show here.', 'विज़िट बुक करें, कतार में आपकी जगह यहाँ दिखेगी।')}</p></div>}
    {q.data?.map(s => <section key={s.sessionId} style={{ marginBottom: 44 }}>
      <h2>{dayName(s.day, lang)}, {minClock(s.fromMin, lang)} – {minClock(s.toMin, lang)}</h2>
      {s.delay > 0 && <p className="err">{t(`The doctor is running about ${waitText(s.delay, 'en')} late.`, `डॉक्टर लगभग ${waitText(s.delay, 'hi')} देर से हैं।`)}</p>}
      <div className="two"><div>{s.mine.map(m => <Ticket key={m.id} m={m} s={s} busy={busy} here={() => act(async () => { try { await call('/api/bookings/' + m.id, 'PATCH', {}); } finally { await q.load(); } })} cancel={() => act(async () => { await call('/api/bookings/' + m.id, 'DELETE', {}); await q.load(); })} />)}</div>
        <div><h3 style={{ marginBottom: 10 }}>{s.current ? t(`Token ${s.current} is with the doctor`, `टोकन ${s.current} डॉक्टर के पास है`) : t('Nobody is with the doctor yet', 'अभी डॉक्टर के पास कोई नहीं')}</h3>
          <ol className="board">{s.board.map(b => <li key={b.token} className={b.status + (b.mine ? ' mine' : '')}>{b.token}</li>)}</ol>
          <p className="key"><span><i className="mine" />{t('Yours', 'आपका')}</span><span><i className="with_doctor" />{t('With doctor', 'डॉक्टर के पास')}</span><span><i className="arrived" />{t('At the clinic', 'क्लिनिक में')}</span><span><i />{t('Not here yet', 'अभी नहीं आए')}</span></p>
          <p className="hint">{t('Updates by itself every 10 seconds. Times are estimates.', 'हर 10 सेकंड में अपने आप बदलता है। समय अनुमान है।')}</p></div></div>
    </section>)}
    {over.length > 0 && <section><h2>{t('Visit over today', 'आज पूरी हुई विज़िट')}</h2><ul className="list">{over.map(x => <li key={x.id} className="row apart"><span><b>{x.name}</b> · {t('token', 'टोकन')} {x.token}</span>{x.rx ? <Link className="btn line sm" href={'/rx/' + x.rx}>{t('Open prescription', 'पर्ची खोलें')}</Link> : <span className="soft">{t('No prescription yet', 'अभी पर्ची नहीं')}</span>}</li>)}</ul></section>}
    {msg && <div className="toast on-dark" role="alert"><b>{msg.title}</b>{msg.body}<br /><button onClick={() => setToast(null)}>{t('OK', 'ठीक है')}</button></div>}
  </main>;
}

function Ticket({ m, s, busy, here, cancel }: { m: Mine; s: Queue; busy: boolean; here: () => void; cancel: () => void }) {
  const { t, lang } = useApp(), told = m.status === 'booked' && m.here, mustGo = s.isToday && m.status === 'booked' && !m.here && m.leaveAt <= Date.now() + 60_000;
  const [big, small] = m.status === 'with_doctor' ? [t("It's your turn", 'आपकी बारी है'), t('Please go in to the doctor.', 'कृपया डॉक्टर के पास जाएँ।')]
    : m.status === 'arrived' ? [m.ahead <= 1 ? t("You're next", 'अगला नंबर आपका है') : t(`${m.ahead} ahead of you`, `आपसे आगे ${m.ahead}`), t('The clinic has confirmed you are here. Please stay nearby.', 'क्लिनिक ने आपके आने की पुष्टि कर दी है। कृपया पास में रहें।')]
    : told ? [t('Waiting for reception to confirm', 'रिसेप्शन की पुष्टि का इंतज़ार'), t('We told them you are here. Please go to the desk.', 'हमने बता दिया है कि आप आ गए हैं। कृपया काउंटर पर जाएँ।')]
    : m.passed ? [t('Your number has been called', 'आपका नंबर निकल चुका है'), t('Come now. Tell reception when you arrive and you will be seen next.', 'अभी आएँ। पहुँचकर रिसेप्शन को बताएँ, आपको जल्दी बुलाया जाएगा।')]
    : mustGo ? [t('Leave for the clinic now', 'अभी क्लिनिक के लिए निकलें'), t('Tell reception when you arrive.', 'पहुँचकर रिसेप्शन को बताएँ।')]
    : [m.ahead ? t(`${m.ahead} ahead of you`, `आपसे आगे ${m.ahead}`) : t("You're first", 'आप पहले हैं'), t(`Leave at about ${clock(m.leaveAt, 'en')}. We will tell you.`, `लगभग ${clock(m.leaveAt, 'hi')} पर निकलें। हम बताएँगे।`)];
  return <article style={{ marginBottom: 26 }}>
    <div className={'ticket' + (mustGo || (m.passed && !told) || m.status === 'with_doctor' ? ' go' : '')}><div className="no">{m.token}<small>{t('token', 'टोकन')}</small></div><div className="what"><b>{m.name}</b><p className="big">{big}</p><p>{small}</p></div></div>
    {s.isToday && m.status === 'booked' && !m.here && <button className="btn wide" disabled={busy} onClick={here}>{t("I'm at the clinic", 'मैं क्लिनिक पहुँच गया/गई')}</button>}
    {m.status !== 'with_doctor' && <dl className="facts">
      {s.isToday && <div><dt>{t('About how long', 'लगभग कितनी देर')}</dt><dd>{waitText(m.wait, lang)}</dd></div>}
      <div><dt>{t('Your turn, about', 'आपकी बारी, लगभग')}</dt><dd>{clock(m.turnAt, lang)}</dd></div>
      <div><dt>{t('Trip to the clinic', 'क्लिनिक तक का समय')}</dt><dd>{waitText(m.travel, lang)}</dd></div></dl>}
    <div className="row apart"><span className="soft">{t('Reason: ', 'कारण: ')}{m.reason}</span>{m.status !== 'with_doctor' && <Sure ask={t('Yes, cancel it', 'हाँ, रद्द करें')} onYes={cancel}>{t('Cancel token', 'टोकन रद्द करें')}</Sure>}</div>
  </article>;
}
