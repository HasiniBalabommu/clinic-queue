'use client';
import { PatientTabs, useGoHome } from '../door';
import { ProfileForm } from '../forms';
import { Loading, useApp, useLive } from '../ui';

export default function SignUp() {
  const { t, me, refresh } = useApp(), d = useLive<{ start?: { lat: number; lng: number } }>(me === null ? '/api/me' : null, 0); useGoHome();
  if (me || (!d.data && !d.err)) return <Loading />;
  return <main className="narrow"><h1>{t('Patient sign-up', 'मरीज़ साइन अप')}</h1><PatientTabs now="signup" />
    <p>{t('You only do this once. Next time, log in with your email and password.', 'यह सिर्फ़ एक बार करना है। अगली बार ईमेल और पासवर्ड से लॉगिन करें।')}</p>
    <ProfileForm start={d.data?.start ?? { lat: 13.0827, lng: 80.2707 }} done={refresh} /></main>;
}
