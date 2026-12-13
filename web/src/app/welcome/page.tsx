'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ProfileForm } from '../forms';
import { Loading, homeFor, useApp, useOnly } from '../ui';

export default function Welcome() {
  const { t, refresh } = useApp(), me = useOnly('user'), router = useRouter();
  useEffect(() => { if (me?.role || me?.request) router.replace(homeFor(me)); }, [me, router]);
  if (!me || me.role || me.request) return <Loading />;
  return <main className="narrow"><h1>{t('Tell us about you', 'अपने बारे में बताएँ')}</h1><p>{t('You only do this once.', 'यह सिर्फ़ एक बार करना है।')}</p><ProfileForm me={me} done={async () => { await refresh(); router.push('/book'); }} /><p style={{ marginTop: 28 }}><Link href="/clinic/join">{t('I work at the clinic', 'मैं क्लिनिक में काम करता/करती हूँ')}</Link></p></main>;
}
