'use client';
import { useRouter } from 'next/navigation';
import { ProfileForm } from '../forms';
import { Loading, useApp, useOnly } from '../ui';

export default function Welcome() {
  const { t, refresh } = useApp(), me = useOnly('user'), router = useRouter();
  if (!me) return <Loading />;
  return <main className="narrow"><h1>{t('Tell us about you', 'अपने बारे में बताएँ')}</h1><p>{t('You only do this once.', 'यह सिर्फ़ एक बार करना है।')}</p><ProfileForm me={me} done={async () => { await refresh(); router.push('/book'); }} /></main>;
}
