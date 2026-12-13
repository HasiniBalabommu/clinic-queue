'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Lang } from '@/lib/words';

export type Person = { id: string; name: string; age: number; relation: string };
export type MeData = {
  email: string; role: 'admin' | 'reception' | 'doctor' | null; staffName: string | null; demo: boolean; unread: number; pushKey: string | null;
  clinic: { name: string; address: string; phone: string; email: string; lat: number; lng: number; hours: { days: number[]; from: string; to: string }[]; alertAhead: number };
  profile: { name: string; mobile: string; travelMinutes: number; address: string; lat: number; lng: number } | null; people: Person[];
};
export class CallError extends Error { constructor(public code: string, public en: string, public hi: string, public status: number) { super(en); } }

/** Talks to our server. Always throws a message that can be shown. */
export async function call<T = any>(url: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(url, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new CallError('offline', 'No internet connection. Please check and try again.', 'इंटरनेट नहीं है। जाँचकर फिर कोशिश करें।', 0); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const codes: Record<string, [string, string]> = {
      INVALID_EMAIL_OR_PASSWORD: ['That login or password is not right. Please check both.', 'लॉगिन या पासवर्ड सही नहीं है। दोनों जाँचें।'], INVALID_PASSWORD: ['Your password now is not right.', 'अभी का पासवर्ड सही नहीं है।'],
      INVALID_EMAIL: ['Please enter a valid email address.', 'कृपया सही ईमेल डालें।']
    };
    const [en, hi] = codes[d.code] ?? [d.en || (r.status === 429 ? 'Too many tries. Please wait a few minutes.' : 'Something went wrong. Please try again.'), d.hi || 'कुछ गड़बड़ हुई। फिर कोशिश करें।'];
    throw new CallError(d.error || d.code || 'error', en, hi, r.status);
  }
  return d;
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (en: string, hi: string) => string; me: MeData | null | undefined; refresh: () => Promise<MeData | null>; errText: (e: unknown) => string };
const C = createContext<Ctx>(null!);
export const useApp = () => useContext(C);

export function Providers({ start, children }: { start: Lang; children: ReactNode }) {
  const [lang, set] = useState<Lang>(start);
  const [me, setMe] = useState<MeData | null | undefined>(undefined);
  const refresh = useCallback(async () => {
    try { const r = await call<MeData & { guest?: boolean }>('/api/me'), m = r.guest ? null : r; setMe(m); return m; } catch (e) { if (e instanceof CallError && e.status === 401) setMe(null); return null; }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const setLang = (l: Lang) => { set(l); document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`; document.documentElement.lang = l; };
  const t = (en: string, hi: string) => lang === 'hi' ? hi : en;
  const errText = (e: unknown) => e instanceof CallError ? t(e.en, e.hi) : t('Something went wrong. Please try again.', 'कुछ गड़बड़ हुई। फिर कोशिश करें।');
  return <C.Provider value={{ lang, setLang, t, me, refresh, errText }}><Frame>{children}</Frame></C.Provider>;
}

export const homeFor = (m: MeData | null) => !m ? '/login' : m.role === 'doctor' ? '/doctor' : m.role === 'admin' ? '/admin' : m.role ? '/desk' : m.profile ? '/home' : '/';

/** Logged in: a sidebar with the menu and the clinic's contact details. On phones it opens from the Menu button. */
function Frame({ children }: { children: ReactNode }) {
  const { t, lang, setLang, me } = useApp(), path = usePathname(), [open, setOpen] = useState(false), menu = useRef<HTMLButtonElement>(null), side = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    side.current?.querySelector<HTMLElement>('a,button')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); menu.current?.focus(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [open]);
  if (path === '/board') return children;
  const home = homeFor(me ?? null), dash: [string, string] = [home, t('Dashboard', 'डैशबोर्ड')], desk: [string, string] = ['/desk', t('Reception', 'रिसेप्शन')], tv: [string, string] = ['/board', t('TV screen', 'टीवी स्क्रीन')];
  const links: [string, string][] = !me ? []
    : me.role === 'admin' ? [dash, desk, ['/settings', t('Clinic settings', 'क्लिनिक सेटिंग')], tv]
    : me.role === 'doctor' ? [dash, desk, tv] : me.role ? [dash, tv]
    : me.profile ? [dash, ['/book', t('Book a visit', 'विज़िट बुक करें')], ['/visits', t('Visits', 'विज़िट')], ['/alerts', t('Alerts', 'सूचनाएँ')], ['/account', t('Account', 'खाता')]] : [];
  const out = async () => { await call('/api/auth/sign-out', 'POST', {}).catch(() => {}); location.href = '/'; };
  const language = <button className="plain" lang={lang === 'hi' ? 'en' : 'hi'} onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}>{lang === 'hi' ? 'English' : 'हिंदी'}</button>;
  const foot = <footer>{t('Student project. Not for emergencies: call 112.', 'छात्र प्रोजेक्ट। आपातकाल में 112 पर कॉल करें।')} <Link href="/privacy">{t('Privacy', 'गोपनीयता')}</Link></footer>;
  const count = me && me.unread > 0 && <span className="count">{me.unread}</span>;
  if (!me || !links.length) return <>
    <header className="bar on-dark"><div className="in"><Link className="brand" href={me ? home : '/'}>{me ? me.clinic.name : 'Clinic Queue'}</Link>{language}
      {me ? <button className="plain" onClick={out}>{t('Log out', 'लॉग आउट')}</button> : me === null && path !== '/' && !/(login|signup)$/.test(path) && <Link className="btn slip sm" href="/login">{t('Log in', 'लॉगिन')}</Link>}</div></header>
    {children}{foot}</>;
  return <div className="shell">
    <header className="bar phone on-dark"><div className="in"><button ref={menu} className="plain" aria-expanded={open} aria-controls="side" onClick={() => setOpen(true)}>{t('Menu', 'मेनू')}{count}</button><Link className="brand" href={home}>{me.clinic.name}</Link>{language}</div></header>
    {open && <div className="shade" onClick={() => setOpen(false)} />}
    <aside ref={side} id="side" className={'side on-dark' + (open ? ' open' : '')}>
      <div className="row apart"><Link className="brand" href={home}>{me.clinic.name}</Link><button className="plain close" onClick={() => { setOpen(false); menu.current?.focus(); }}>{t('Close', 'बंद करें')}</button></div>
      <nav aria-label={t('Main', 'मुख्य')}>{links.map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? 'page' : undefined}>{l}{h === '/alerts' && count}</Link>)}</nav>
      <Contact c={me.clinic} />
      <div className="end"><span className="wide-only">{language}</span><button className="plain" onClick={out}>{t('Log out', 'लॉग आउट')}</button></div>
    </aside>
    <div className="page">{me.demo && <DemoBar />}{children}{foot}</div>
  </div>;
}
function Contact({ c }: { c: MeData['clinic'] }) {
  const { t } = useApp();
  return <address><b>{t('Contact the clinic', 'क्लिनिक से संपर्क')}</b>
    {c.address && <p>{c.address}<br /><a href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} target="_blank" rel="noopener noreferrer">{t('Get directions', 'रास्ता देखें')}</a></p>}
    {c.phone && <p><a href={'tel:' + c.phone.replace(/[^\d+]/g, '')}>{c.phone}</a></p>}{c.email && <p><a href={'mailto:' + c.email}>{c.email}</a></p>}</address>;
}
function DemoBar() {
  const { t, me } = useApp();
  const now = me!.role ?? 'patient', names = { patient: t('Patient', 'मरीज़'), reception: t('Reception', 'रिसेप्शन'), doctor: t('Doctor', 'डॉक्टर'), admin: t('Clinic owner', 'क्लिनिक मालिक') };
  return <div className="demo"><div className="in"><b>{t('View as', 'इनकी तरह देखें')}</b>
    {(Object.keys(names) as (keyof typeof names)[]).map(r => <DemoButton key={r} as={r} pressed={r === now}>{names[r]}</DemoButton>)}
    <span>{t('Demo. All people here are made up.', 'डेमो। यहाँ सभी लोग काल्पनिक हैं।')}</span></div></div>;
}
export function DemoButton({ as, pressed, className, children }: { as: string; pressed?: boolean; className?: string; children: ReactNode }) {
  const { refresh, errText } = useApp(), router = useRouter(); const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  return <><button className={className} aria-pressed={pressed} disabled={busy} onClick={async () => {
    setBusy(true); setErr('');
    try { await call('/api/demo', 'POST', { as }); router.push(homeFor(await refresh())); } catch (e) { setErr(errText(e)); }
    setBusy(false);
  }}>{children}</button>{err && <span role="alert" className="err">{err}</span>}</>;
}

/** Sends people to the right page if this one is not for them. Returns the person once known. */
export function useOnly(who: 'patient' | 'doctor' | 'admin' | 'staff' | 'user') {
  const { me } = useApp(), router = useRouter();
  const ok = !!me && (who === 'user' || (who === 'patient' ? Boolean(me.profile) : who === 'staff' ? Boolean(me.role) : me.role === who));
  useEffect(() => { if (me !== undefined && !ok) router.replace(!me && who !== 'user' && who !== 'patient' ? '/clinic/login' : homeFor(me)); }, [me, ok, who, router]);
  return ok ? me! : null;
}
/** Keeps a page fresh: every `sec` seconds, and at once when the person comes back to the tab. */
export function useLive<T>(url: string | null, sec = 10) {
  const [data, set] = useState<T | null>(null), [err, setErr] = useState<unknown>(null);
  const run = useRef(0);
  const load = useCallback(async () => {
    if (!url) return; const n = ++run.current;
    try { const d = await call<T>(url); if (n === run.current) { set(d); setErr(null); } } catch (e) { if (n === run.current) setErr(e); }
  }, [url]);
  useEffect(() => {
    load(); if (!sec) return;
    const i = setInterval(load, sec * 1000), v = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', v); };
  }, [load, sec]);
  return { data, err, load };
}
/** Runs one action at a time and shows its error. */
export function useAct() {
  const { errText } = useApp(); const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  /* gives back what `fn` gave, true if that was nothing, or false after an error */
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(''); try { const r = await fn(); return r === undefined ? true : r; } catch (e) { setErr(errText(e)); return false; } finally { setBusy(false); } };
  return { busy, err, act, setErr };
}
export const Err = ({ text }: { text: string }) => text ? <p className="err" role="alert">{text}</p> : null;
export const Loading = () => <main><p className="soft">{useApp().t('Loading…', 'लोड हो रहा है…')}</p></main>;

/** Asks "are you sure" in place, then runs. */
export function Sure({ children, ask, onYes, className = 'btn line sm', disabled }: { children: ReactNode; ask: string; onYes: () => void; className?: string; disabled?: boolean }) {
  const { t } = useApp(); const [open, set] = useState(false);
  if (!open) return <button type="button" className={className} disabled={disabled} onClick={() => set(true)}>{children}</button>;
  return <span className="row"><button type="button" autoFocus className="btn bad sm" onClick={() => { set(false); onYes(); }}>{ask}</button><button type="button" className="btn line sm" onClick={() => set(false)}>{t('No', 'नहीं')}</button></span>;
}

/* ---------- dates and times, always India time ---------- */
const loc = (l: Lang) => l === 'hi' ? 'hi-IN' : 'en-IN';
export const clock = (ms: number, l: Lang) => new Intl.DateTimeFormat(loc(l), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(ms);
export const minClock = (min: number, l: Lang) => new Intl.DateTimeFormat(loc(l), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(min * 60_000);
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
export function dayName(day: string, l: Lang) {
  const diff = Math.round((Date.parse(day) - Date.parse(today())) / 86_400_000);
  if (diff === 0) return l === 'hi' ? 'आज' : 'Today'; if (diff === 1) return l === 'hi' ? 'कल' : 'Tomorrow';
  return new Intl.DateTimeFormat(loc(l), { weekday: 'short', day: 'numeric', month: 'short', ...(Math.abs(diff) > 300 ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(Date.parse(day));
}
export const relations: Record<string, [string, string]> = { self: ['You', 'आप'], child: ['Child', 'बच्चा'], spouse: ['Husband or wife', 'पति या पत्नी'], parent: ['Parent', 'माता या पिता'], sibling: ['Brother or sister', 'भाई या बहन'], other: ['Other', 'अन्य'] };
