'use client';
import { useEffect, useState } from 'react';
import { call, useAct, useApp, Err } from './ui';

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** Turns browser notifications on or off for this phone or computer. */
export function PushSwitch({ quiet }: { quiet?: boolean }) {
  const { t, lang, me } = useApp(), { busy, err, act } = useAct();
  const [state, set] = useState<'?' | 'no' | 'blocked' | 'off' | 'on'>('?');
  useEffect(() => {
    if (!me?.pushKey || !('serviceWorker' in navigator) || !('PushManager' in window)) return set('no');
    if (Notification.permission === 'denied') return set('blocked');
    navigator.serviceWorker.getRegistration('/sw.js').then(r => r?.pushManager.getSubscription()).then(async s => {
      if (!s || Notification.permission !== 'granted') return set('off');
      await call('/api/push', 'POST', { ...s.toJSON(), lang }); set('on'); // keeps it linked to whoever is logged in now
    }).catch(() => set('off'));
  }, [me?.pushKey, me?.email, lang]);
  const on = () => act(async () => {
    if (await Notification.requestPermission() !== 'granted') return set(Notification.permission === 'denied' ? 'blocked' : 'off');
    await navigator.serviceWorker.register('/sw.js'); const reg = await navigator.serviceWorker.ready;
    const s = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(me!.pushKey!) });
    await call('/api/push', 'POST', { ...s.toJSON(), lang }); set('on');
  });
  const off = () => act(async () => {
    const s = await (await navigator.serviceWorker.getRegistration('/sw.js'))?.pushManager.getSubscription();
    if (s) { await call('/api/push', 'DELETE', { endpoint: s.endpoint }); await s.unsubscribe(); } set('off');
  });
  if (state === '?' || (quiet && state !== 'off')) return null;
  return <div className="panel"><h3>{t('Notifications on this device', 'इस डिवाइस पर सूचनाएँ')}</h3>
    {state === 'no' && <p>{t('This browser cannot show them here. On an iPhone, add this site to your Home Screen first. Until then, keep this page open.', 'यह ब्राउज़र यहाँ सूचना नहीं दिखा सकता। iPhone पर पहले साइट को Home Screen पर जोड़ें। तब तक यह पेज खुला रखें।')}</p>}
    {state === 'blocked' && <p>{t('They are blocked. Allow notifications for this site in your browser settings.', 'सूचनाएँ बंद हैं। ब्राउज़र सेटिंग में इस साइट को अनुमति दें।')}</p>}
    {state === 'off' && <><p>{t('Get told when to leave, even when this page is closed.', 'पेज बंद होने पर भी पता चले कि कब निकलना है।')}</p><button className="btn slip sm" disabled={busy} onClick={on}>{t('Turn on notifications', 'सूचनाएँ चालू करें')}</button></>}
    {state === 'on' && <><p>{t('They are on.', 'चालू हैं।')}</p><button className="btn line sm" disabled={busy} onClick={off}>{t('Turn off', 'बंद करें')}</button></>}
    <Err text={err} /></div>;
}
