'use client';
import Link from 'next/link';
import { Err, Loading, dayName, useApp, useLive, useOnly } from '../ui';

type V = { id: string; token: number; status: string; name: string; day: string; reason: string; rx: string | null; doctor: string | null };
export default function Visits() {
  const { t, lang, errText } = useApp(), me = useOnly('patient'), v = useLive<V[]>(me ? '/api/visits' : null, 30);
  if (!me || (!v.data && !v.err)) return <Loading />;
  const st: Record<string, string> = { done: t('Seen', 'दिखाया'), cancelled: t('Cancelled', 'रद्द'), no_show: t('Not attended', 'नहीं आए'), missed: t('Not attended', 'नहीं आए') };
  return <main><h1>{t('Visits and prescriptions', 'विज़िट और पर्चियाँ')}</h1><Err text={v.err ? errText(v.err) : ''} />
    {v.data?.length === 0 && <p>{t('Finished visits will show here with their prescriptions.', 'पूरी हुई विज़िट और पर्चियाँ यहाँ दिखेंगी।')}</p>}
    <ul className="list">{v.data?.map(x => <li key={x.id} className="row apart"><div><h3>{x.name}, {dayName(x.day, lang)}</h3><span className="soft">{x.reason} · {t('token', 'टोकन')} {x.token} · {st[x.status]}{x.doctor && ` · ${x.doctor}`}</span></div>{x.rx ? <Link className="btn sm" href={'/rx/' + x.rx}>{t('Open prescription', 'पर्ची खोलें')}</Link> : x.status === 'done' && <span className="soft">{t('No prescription yet', 'अभी पर्ची नहीं')}</span>}</li>)}</ul></main>;
}
