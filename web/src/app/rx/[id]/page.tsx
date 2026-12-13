'use client';
import { useParams } from 'next/navigation';
import { Err, Loading, dayName, useApp, useLive, useOnly } from '../../ui';

export default function RxPage() {
  const { t, lang, errText } = useApp(), me = useOnly('user'), { id } = useParams<{ id: string }>(), r = useLive<any>(me ? '/api/rx/' + id : null, 0), x = r.data;
  if (r.err) return <main className="narrow"><Err text={errText(r.err)} /></main>;
  if (!me || !x) return <Loading />;
  return <main style={{ maxWidth: 820 }}><h1 className="noprint">{t('Prescription', 'पर्ची')}</h1>
    <article className="sheet"><header><div><h2 style={{ margin: 0 }}>{x.clinic.name}</h2><span>{x.clinic.address}{x.clinic.phone && !x.demo && ` · ${x.clinic.phone}`}</span></div><div><b>{x.doctor}</b>{x.regNo && <><br />{t('Reg. no. ', 'पंजीकरण सं. ')}{x.regNo}</>}</div></header>
      <p><b>{x.patient}</b>, {x.age} · {dayName(x.day, lang)} ({x.day}) · {t('token', 'टोकन')} {x.token}</p>
      {x.diagnosis && <><h3>{t('Diagnosis', 'जाँच का नतीजा')}</h3><p>{x.diagnosis}</p></>}
      {x.medicines.length > 0 && <><h3>{t('Medicines', 'दवाइयाँ')}</h3><div className="scroll"><table><thead><tr><th>{t('Medicine', 'दवा')}</th><th>{t('Dose', 'खुराक')}</th><th>{t('When', 'कब')}</th><th>{t('How long', 'कितने दिन')}</th></tr></thead><tbody>{x.medicines.map((m: any, i: number) => <tr key={i}><td><b>{m.name}</b></td><td>{m.dose}</td><td>{m.when}</td><td>{m.days}</td></tr>)}</tbody></table></div><br /></>}
      {x.advice && <><h3>{t('Advice', 'सलाह')}</h3><p>{x.advice}</p></>}{x.followUp && <><h3>{t('Come back', 'फिर कब आएँ')}</h3><p>{x.followUp}</p></>}
      {x.demo && <p className="soft">{t('Sample from the demo. Not medical advice.', 'डेमो का नमूना। यह चिकित्सा सलाह नहीं है।')}</p>}</article>
    <div className="row noprint"><button className="btn" onClick={() => print()}>{t('Print or save as PDF', 'प्रिंट या PDF सेव करें')}</button>{x.fileType && <a className="btn alt" href={`/api/rx/${id}/file`}>{t("Download doctor's file", 'डॉक्टर की फ़ाइल लें')}</a>}</div></main>;
}
