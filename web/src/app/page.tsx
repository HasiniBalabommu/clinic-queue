'use client';
import Link from 'next/link';
import { DemoButton, homeFor, useApp } from './ui';

export default function Landing() {
  const { t, me } = useApp();
  const steps: [string, string][] = [
    [t('Book from home', 'घर से बुक करें'), t('Choose who is ill and why. Two children get tokens one after the other.', 'किसे दिखाना है और क्यों, चुनें। दो बच्चों को लगातार टोकन मिलते हैं।')],
    [t('Watch the queue live', 'कतार लाइव देखें'), t('See the token inside, how many are ahead and about how long it will take.', 'अंदर कौन सा टोकन है, आगे कितने हैं और कितना समय लगेगा, देखें।')],
    [t('Leave at the right time', 'सही समय पर निकलें'), t('We work out the trip from your address and tell you when to go. Your prescription comes here too.', 'आपके पते से सफ़र का समय निकालकर बताते हैं कब निकलना है। पर्ची भी यहीं मिलती है।')]
  ];
  const doors: [string, string, string, string][] = [
    ['', t('Patients', 'मरीज़'), t('Book a visit and follow the queue.', 'विज़िट बुक करें और कतार देखें।'), 'slip'],
    ['/clinic', t('Clinic staff', 'क्लिनिक स्टाफ़'), t('Confirm arrivals and run the queue.', 'आने की पुष्टि करें और कतार चलाएँ।'), 'slip']
  ];
  return <>
    <section className="hero on-dark"><div className="in">
      <div><h1>{t('Wait at home, not in the waiting room', 'इंतज़ार घर पर करें, वेटिंग रूम में नहीं')}</h1>
        <p>{t('Take a clinic token online, watch your turn come closer and get told when to leave.', 'ऑनलाइन टोकन लें, अपनी बारी पास आते देखें और जानें कब निकलना है।')}</p>
        {me ? <Link className="btn slip" href={homeFor(me)}>{t('Open my page', 'मेरा पेज खोलें')}</Link> : <>
          <div className="doors">{doors.map(([base, name, about, slip]) => <section key={name}><h2>{name}</h2><p>{about}</p><div className="row">
            <Link className={'btn sm ' + slip} href={base + '/login'} aria-label={t('Log in', 'लॉगिन') + ': ' + name}>{t('Log in', 'लॉगिन')}</Link><Link className="btn alt sm" href={base + '/signup'} aria-label={t('Sign up', 'साइन अप') + ': ' + name}>{t('Sign up', 'साइन अप')}</Link></div></section>)}</div>
          <div className="row"><span>{t('Just looking?', 'सिर्फ़ देखना है?')}</span><DemoButton as="patient" className="btn alt sm">{t('Try the demo', 'डेमो देखें')}</DemoButton></div></>}</div>
      <div className="screen" role="img" aria-label={t('Example waiting room screen: token 5 is with the doctor, yours is 10', 'उदाहरण: टोकन 5 अंदर है, आपका 10 है')}><p className="lab">{t('With the doctor now', 'अभी डॉक्टर के पास')}</p><p className="num">5</p><ol>{[6, 7, 8, 9].map(n => <li key={n}>{n}</li>)}<li className="me">10 · {t('you', 'आप')}</li></ol></div>
    </div></section>
    <main><ol className="how">{steps.map(([h, b]) => <li key={h}><h3>{h}</h3><p>{b}</p></li>)}</ol></main>
  </>;
}
