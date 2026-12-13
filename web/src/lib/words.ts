export type Lang = 'en' | 'hi';
type Data = { token: number; name: string; minutes?: number; ahead?: number };

export function waitText(min: number, lang: Lang) {
  const r = min <= 10 ? Math.max(1, Math.round(min)) : Math.round(min / 5) * 5;
  const h = Math.floor(r / 60), m = r % 60;
  if (!h) return lang === 'hi' ? `${m} मिनट` : `${m} min`;
  return lang === 'hi' ? `${h} घंटे${m ? ` ${m} मिनट` : ''}` : `${h} hr${m ? ` ${m} min` : ''}`;
}
/** Alert wording. Never mentions the reason for the visit. */
export function alertText(kind: string, d: Data, lang: Lang) {
  const w = waitText(d.minutes ?? 0, lang), t = `#${d.token}`;
  const en: Record<string, [string, string]> = {
    booked: [`Token ${t} booked`, `${d.name} has token ${t}. We'll tell you when to leave.`],
    leave_now: ['Time to leave for the clinic', `${d.name}, token ${t}. Your turn is in about ${w}.`],
    next: ["You're next", `${d.name}, token ${t}. Please stay near the doctor's room.`],
    your_turn: ["It's your turn", `${d.name}, token ${t}. Please go in to the doctor.`],
    delay: ['The doctor is running late', `About ${w} late. ${d.name}, token ${t}.`],
    prescription: ['Prescription ready', `${d.name}'s prescription is ready. Log in to see it.`]
  };
  const hi: Record<string, [string, string]> = {
    booked: [`टोकन ${t} बुक हुआ`, `${d.name} का टोकन ${t} है। कब निकलना है, हम बताएँगे।`],
    leave_now: ['क्लिनिक के लिए निकलें', `${d.name}, टोकन ${t}। आपकी बारी लगभग ${w} में है।`],
    next: ['अगला नंबर आपका है', `${d.name}, टोकन ${t}। डॉक्टर के कमरे के पास रहें।`],
    your_turn: ['आपकी बारी आ गई', `${d.name}, टोकन ${t}। कृपया डॉक्टर के पास जाएँ।`],
    delay: ['डॉक्टर को देर हो रही है', `लगभग ${w} की देरी। ${d.name}, टोकन ${t}।`],
    prescription: ['पर्ची तैयार है', `${d.name} की पर्ची तैयार है। देखने के लिए लॉगिन करें।`]
  };
  const [title, body] = (lang === 'hi' ? hi : en)[kind] ?? ['', ''];
  return { title, body };
}
