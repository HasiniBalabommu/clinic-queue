'use client';
import { useEffect } from 'react';
import { alertText } from '@/lib/words';
import { PushSwitch } from '../push';
import { Loading, call, clock, dayName, useApp, useLive, useOnly } from '../ui';

export default function Alerts() {
  const { t, lang, refresh } = useApp(), me = useOnly('patient'), n = useLive<any[]>(me ? '/api/alerts' : null, 15);
  const unread = n.data?.some(x => !x.readAt);
  useEffect(() => { if (unread) call('/api/alerts', 'POST', {}).then(refresh).catch(() => {}); }, [unread, refresh]);
  if (!me || !n.data) return <Loading />;
  return <main className="narrow"><h1>{t('Alerts', 'सूचनाएँ')}</h1><PushSwitch />{!n.data.length && <p>{t('Nothing yet. We will write here when your turn is close.', 'अभी कुछ नहीं। बारी पास आने पर यहाँ लिखेंगे।')}</p>}
    <ul className="list">{n.data.map(x => { const a = alertText(x.kind, x.data, lang), at = Date.parse(x.at); return <li key={x.id}><div className="row apart"><h3>{a.title}</h3><span className="soft">{dayName(new Date(at + 330 * 60_000).toISOString().slice(0, 10), lang)}, {clock(at, lang)}</span></div>{a.body}</li>; })}</ul></main>;
}
