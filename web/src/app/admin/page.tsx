'use client';
import Link from 'next/link';
import { Err, Loading, clock, dayName, useApp, useLive, useOnly } from '../ui';

export default function Admin() {
  const { t, lang, errText } = useApp(), me = useOnly('admin'), d = useLive<any>(me ? '/api/admin' : null, 20);
  if (d.err && !d.data) return <main><Err text={errText(d.err)} /></main>; if (!me || !d.data) return <Loading />;
  const { stats: s, events, staff } = d.data, asked = staff.filter((x: any) => x.pending).length, n = (v: number | null) => v === null ? '–' : `${v} ${t('min', 'मिनट')}`;
  return <main><h1>{t('Clinic today', 'आज क्लिनिक')}</h1>
    {asked > 0 && <div className="panel row apart"><b>{t(`${asked} waiting for your approval to join as staff`, `${asked} स्टाफ़ अनुरोध आपकी मंज़ूरी के इंतज़ार में`)}</b><Link className="btn sm" href="/settings">{t('Check requests', 'अनुरोध देखें')}</Link></div>}
    <dl className="facts">{([[t('Tokens given', 'दिए गए टोकन'), s.tokens], [t('Patients seen', 'देखे गए मरीज़'), s.seen], [t('No-shows', 'नहीं आए'), s.noShow], [t('Wait after arriving', 'आने के बाद इंतज़ार'), n(s.waitInClinic)], [t('Average visit', 'औसत विज़िट'), n(s.visit)], [t('Registered people', 'पंजीकृत लोग'), s.patients]] as [string, string][]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    <h2 style={{ marginTop: 36 }}>{t('Activity', 'गतिविधि')}</h2><p className="hint">{t('Who did what. Patient names are not recorded here.', 'किसने क्या किया। मरीज़ों के नाम यहाँ नहीं होते।')}</p>
    <ul className="list">{events.map((e: any, i: number) => { const at = Date.parse(e.at); return <li key={i} className="row apart" style={{ padding: '8px 0' }}><span><b>{e.actor}</b> {e.action}{e.target && `, ${e.target}`}</span><span className="hint">{dayName(new Date(at + 330 * 60_000).toISOString().slice(0, 10), lang)}, {clock(at, lang)}</span></li>; })}</ul></main>;
}
