'use client';
import { useApp, useLive } from '../ui';
export default function Board() {
  const { t } = useApp(), b = useLive<any>('/api/board', 5).data;
  return <main className="tv" style={{ maxWidth: 'none' }}><h1>{b?.clinic ?? ''}</h1><h1>{t('With the doctor now', 'अभी डॉक्टर के पास')}</h1><p className={b?.current ? 'num' : 'none'} aria-live="polite">{b ? b.current ?? t('Nobody yet', 'अभी कोई नहीं') : ''}</p>{b?.next.length > 0 && <><h1>{t('Next', 'अगले')}</h1><div className="next">{b.next.map((n: number) => <span key={n}>{n}</span>)}</div></>}</main>;
}
