'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AddPerson } from '../forms';
import { Err, Loading, call, clock, dayName, minClock, relations, useAct, useApp, useLive, useOnly } from '../ui';

type Slot = { day: string; fromMin: number; toMin: number; waiting: number; left: number; turnAt: number };
export default function Book() {
  const { t, lang, refresh } = useApp(), me = useOnly('patient'), router = useRouter(), { busy, err, act, setErr } = useAct();
  const slots = useLive<Slot[]>(me ? '/api/slots' : null, 30), [who, setWho] = useState<Record<string, string>>({}), [slot, setSlot] = useState('');
  if (!me || !slots.data) return <Loading />;
  const key = (s: Slot) => s.day + s.fromMin, picked = slots.data.find(s => key(s) === slot), n = Object.keys(who).length;
  return <main className="narrow"><h1>{t('Book a visit', 'विज़िट बुक करें')}</h1>
    <fieldset><legend>{t('Who is the visit for?', 'किसे दिखाना है?')}</legend>
      {me.people.map(p => <div className="pick" key={p.id}><label className="check"><input type="checkbox" checked={p.id in who} onChange={e => { const w = { ...who }; if (e.target.checked) w[p.id] = ''; else delete w[p.id]; setWho(w); }} /><span><b>{p.name}</b>, {p.age} <span className="soft">({relations[p.relation]?.[lang === 'hi' ? 1 : 0]})</span></span></label>
        {p.id in who && <label>{t(`Why does ${p.name.split(' ')[0]} need the doctor?`, `${p.name.split(' ')[0]} को क्या परेशानी है?`)}<input value={who[p.id]} maxLength={300} placeholder={t('For example, fever for two days', 'जैसे, दो दिन से बुखार')} onChange={e => setWho({ ...who, [p.id]: e.target.value })} /></label>}</div>)}
      <AddPerson done={async id => { await refresh(); setWho(w => ({ ...w, [id]: '' })); }} />
    </fieldset>
    <fieldset><legend>{t('When?', 'कब?')}</legend>
      {slots.data.length === 0 && <p className="err">{t('The clinic has no open sessions in the next few days.', 'अगले कुछ दिनों में कोई सेशन खुला नहीं है।')}</p>}
      {slots.data.map(s => <label className="pick" key={key(s)}><input type="radio" name="slot" disabled={!s.left} checked={slot === key(s)} onChange={() => setSlot(key(s))} /><span className="row apart"><b>{dayName(s.day, lang)}, {minClock(s.fromMin, lang)} – {minClock(s.toMin, lang)}</b><span>{!s.left ? t('Full', 'भर गया') : s.waiting ? t(`${s.waiting} waiting`, `${s.waiting} इंतज़ार में`) : t('Nobody waiting', 'कोई इंतज़ार में नहीं')}</span></span>{s.left > 0 && <span className="soft">{t(`Your turn would be at about ${clock(s.turnAt, 'en')}`, `आपकी बारी लगभग ${clock(s.turnAt, 'hi')} पर`)}</span>}</label>)}
    </fieldset>
    <Err text={err} />
    <button className="btn wide" disabled={busy} onClick={() => {
      if (!n) return setErr(t('Choose who the visit is for.', 'चुनें किसे दिखाना है।'));
      if (Object.values(who).some(r => r.trim().length < 2)) return setErr(t('Write the reason for each person.', 'हर व्यक्ति का कारण लिखें।'));
      if (!picked) return setErr(t('Choose a time.', 'समय चुनें।'));
      act(async () => { await call('/api/bookings', 'POST', { day: picked.day, fromMin: picked.fromMin, people: me.people.filter(p => p.id in who).map(p => ({ patientId: p.id, reason: who[p.id] })) }); await refresh(); router.push('/home'); });
    }}>{busy ? t('Booking…', 'बुक हो रहा है…') : n > 1 ? t(`Get ${n} tokens`, `${n} टोकन लें`) : t('Get token', 'टोकन लें')}</button>
  </main>;
}
