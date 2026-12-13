'use client';
import { useApp } from '../ui';
export default function Privacy() {
  const { t } = useApp();
  const parts: [string, string][] = [
    [t('What we keep', 'हम क्या रखते हैं'), t('Your email, name, mobile number, age, home address and map pin, the people you book for, the reason for each visit, your tokens and your prescriptions. For clinic staff: name, username, job and doctor registration number.', 'आपका ईमेल, नाम, मोबाइल नंबर, उम्र, घर का पता और नक्शे की पिन, जिनके लिए आप बुक करते हैं, हर विज़िट का कारण, टोकन और पर्चियाँ। क्लिनिक स्टाफ़ का नाम, यूज़रनेम, काम और डॉक्टर पंजीकरण संख्या।')],
    [t('Why', 'क्यों'), t('To run the queue, tell you when to leave and let the doctor treat you. We do not sell it or use it for advertising.', 'कतार चलाने, कब निकलना है बताने और डॉक्टर के इलाज के लिए। हम इसे बेचते नहीं और विज्ञापन में इस्तेमाल नहीं करते।')],
    [t('Who can see it', 'कौन देख सकता है'), t('Reception sees your name, age and mobile number and how long your trip takes. Only the doctor sees the reason and the prescription. Other patients see only token numbers.', 'रिसेप्शन आपका नाम, उम्र, मोबाइल नंबर और सफ़र का समय देखता है। कारण और पर्ची सिर्फ़ डॉक्टर देखते हैं। दूसरे मरीज़ सिर्फ़ टोकन नंबर देखते हैं।')],
    [t('How it is protected', 'सुरक्षा'), t('Your address, reasons and prescriptions are stored encrypted. Your password is stored scrambled, so nobody can read it. If you forget it, the clinic owner can give you a new one after checking who you are, and that is recorded. Opening a prescription is recorded.', 'आपका पता, कारण और पर्चियाँ एन्क्रिप्ट करके रखी जाती हैं। पासवर्ड इस तरह रखा जाता है कि कोई पढ़ नहीं सकता। भूलने पर क्लिनिक मालिक पहचान जाँचकर नया दे सकते हैं, और इसका रिकॉर्ड रहता है। पर्ची खोलने का रिकॉर्ड रहता है।')],
    [t('Other services', 'अन्य सेवाएँ'), t('The map pictures come from OpenStreetMap, which sees the area you look at but not your name or pin. Notifications pass through your browser maker and contain the name and token, never the reason.', 'नक्शा OpenStreetMap से आता है, जो देखा गया इलाका जानता है पर आपका नाम या पिन नहीं। सूचनाएँ ब्राउज़र कंपनी से होकर आती हैं, उनमें नाम और टोकन होता है, कारण कभी नहीं।')],
    [t('Children', 'बच्चे'), t('Only a parent or guardian may add a child.', 'बच्चे को सिर्फ़ माता-पिता या अभिभावक जोड़ सकते हैं।')],
    [t('Your choices', 'आपके विकल्प'), t('On the Account page you can correct your details, download everything we keep, or delete your account and all its data at once.', 'खाता पेज पर आप जानकारी बदल सकते हैं, सारा डेटा ले सकते हैं, या खाता और सारा डेटा तुरंत मिटा सकते हैं।')],
    [t('About this site', 'इस साइट के बारे में'), t('This is a student project, not a registered medical service. Do not rely on it in an emergency.', 'यह एक छात्र प्रोजेक्ट है, पंजीकृत चिकित्सा सेवा नहीं। आपातकाल में इस पर निर्भर न रहें।')]
  ];
  return <main className="narrow"><h1>{t('Privacy notice', 'गोपनीयता सूचना')}</h1>{parts.map(([h, b]) => <section key={h}><h2 style={{ marginTop: 26 }}>{h}</h2><p>{b}</p></section>)}</main>;
}
