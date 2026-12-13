'use client';
import { useState } from 'react';
import { Password } from '../door';
import { AddPerson, ProfileForm } from '../forms';
import { PushSwitch } from '../push';
import { Err, Loading, Sure, call, relations, useAct, useApp, useOnly } from '../ui';

export default function Account() {
  const { t, lang, refresh } = useApp(), me = useOnly('patient'), { err, act } = useAct(), [ok, setOk] = useState(false);
  if (!me) return <Loading />;
  return <main><h1>{t('Account', 'खाता')}</h1><Err text={err} /><div className="two">
    <section><h2>{t('Your details', 'आपकी जानकारी')}</h2><p className="soft">{t('You log in with ', 'लॉगिन ईमेल: ')}{me.email}</p>{ok && <p className="ok" role="status">{t('Saved.', 'सेव हो गया।')}</p>}<ProfileForm me={me} start={me.clinic} done={async () => { await refresh(); setOk(true); scrollTo(0, 0); }} /></section>
    <div><section style={{ marginBottom: 32 }}><h2>{t('People you book for', 'जिनके लिए आप बुक करते हैं')}</h2><ul className="list">{me.people.map(p => <li key={p.id} className="row apart"><span><b>{p.name}</b>, {p.age} <span className="soft">({relations[p.relation]?.[lang === 'hi' ? 1 : 0]})</span></span>{p.relation !== 'self' && <Sure ask={t('Yes, remove', 'हाँ, हटाएँ')} onYes={() => act(async () => { await call('/api/people/' + p.id, 'DELETE', {}); await refresh(); })}>{t('Remove', 'हटाएँ')}</Sure>}</li>)}</ul><AddPerson done={refresh} /></section>
      <PushSwitch />
      {!me.demo && <ChangePassword />}
      <section><h2>{t('Your data', 'आपका डेटा')}</h2><div className="row"><a className="btn alt sm" href="/api/me/export">{t('Download my data', 'मेरा डेटा लें')}</a>
        <Sure ask={t('Yes, log out everywhere', 'हाँ, हर जगह से लॉग आउट')} onYes={() => act(async () => { await call('/api/auth/revoke-sessions', 'POST', {}); location.href = '/'; })}>{t('Log out on all devices', 'सभी डिवाइस से लॉग आउट')}</Sure>
        <Sure className="btn bad sm" ask={t('Yes, delete everything for good', 'हाँ, सब कुछ हमेशा के लिए मिटाएँ')} onYes={() => act(async () => { await call('/api/me', 'DELETE', { confirm: 'DELETE' }); location.href = '/'; })}>{t('Delete my account', 'मेरा खाता मिटाएँ')}</Sure></div>
        <p className="hint" style={{ marginTop: 10 }}>{t('Deleting removes your family list, tokens, visits and prescriptions. It cannot be undone.', 'मिटाने पर परिवार की सूची, टोकन, विज़िट और पर्चियाँ हट जाएँगी। यह वापस नहीं होगा।')}</p></section></div>
  </div></main>;
}

function ChangePassword() {
  const { t } = useApp(), { busy, err, act, setErr } = useAct(), [ok, setOk] = useState(false);
  return <form style={{ marginBottom: 32 }} noValidate onSubmit={e => {
    e.preventDefault(); const el = e.currentTarget, f = new FormData(el), newPassword = String(f.get('new')); setOk(false);
    if (newPassword.length < 8) return setErr(t('The new password needs at least 8 characters.', 'नए पासवर्ड में कम से कम 8 अक्षर चाहिए।'));
    act(async () => { await call('/api/auth/change-password', 'POST', { currentPassword: f.get('old'), newPassword, revokeOtherSessions: true }); el.reset(); setOk(true); });
  }}><h2>{t('Change password', 'पासवर्ड बदलें')}</h2><Password name="old" label={t('Password now', 'अभी का पासवर्ड')} /><Password name="new" isNew label={t('New password', 'नया पासवर्ड')} />
    <Err text={err} />{ok && <p className="ok" role="status">{t('Password changed. Other devices are logged out.', 'पासवर्ड बदल गया। दूसरे डिवाइस लॉग आउट हो गए।')}</p>}<button className="btn alt sm" disabled={busy}>{t('Change password', 'पासवर्ड बदलें')}</button></form>;
}
