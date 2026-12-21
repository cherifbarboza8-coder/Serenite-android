// Phrases d'aide à montrer à quelqu'un quand on ne parle pas la langue du pays.
export type PhraseLang = { code: string; name: string; rtl?: boolean; lines: [help: string, police: string, followed: string] };

export const PHRASES: PhraseLang[] = [
  { code: 'fr', name: 'Français', lines: ['Aidez-moi, s’il vous plaît.', 'Appelez la police.', 'Quelqu’un me suit.'] },
  { code: 'en', name: 'English', lines: ['Please help me.', 'Call the police.', 'Someone is following me.'] },
  { code: 'es', name: 'Español', lines: ['Ayúdeme, por favor.', 'Llame a la policía.', 'Alguien me está siguiendo.'] },
  { code: 'pt', name: 'Português', lines: ['Ajude-me, por favor.', 'Chame a polícia.', 'Alguém está me seguindo.'] },
  { code: 'it', name: 'Italiano', lines: ['Mi aiuti, per favore.', 'Chiami la polizia.', 'Qualcuno mi sta seguendo.'] },
  { code: 'de', name: 'Deutsch', lines: ['Bitte helfen Sie mir.', 'Rufen Sie die Polizei.', 'Jemand verfolgt mich.'] },
  { code: 'nl', name: 'Nederlands', lines: ['Help me alstublieft.', 'Bel de politie.', 'Iemand volgt mij.'] },
  { code: 'ar', name: 'العربية', rtl: true, lines: ['ساعدني من فضلك.', 'اتصل بالشرطة.', 'شخص ما يتبعني.'] },
  { code: 'tr', name: 'Türkçe', lines: ['Lütfen bana yardım edin.', 'Polisi arayın.', 'Biri beni takip ediyor.'] },
  { code: 'ru', name: 'Русский', lines: ['Помогите мне, пожалуйста.', 'Вызовите полицию.', 'Меня кто-то преследует.'] },
  { code: 'uk', name: 'Українська', lines: ['Допоможіть мені, будь ласка.', 'Викличте поліцію.', 'Мене хтось переслідує.'] },
  { code: 'pl', name: 'Polski', lines: ['Proszę mi pomóc.', 'Proszę wezwać policję.', 'Ktoś mnie śledzi.'] },
  { code: 'el', name: 'Ελληνικά', lines: ['Βοηθήστε με, παρακαλώ.', 'Καλέστε την αστυνομία.', 'Κάποιος με ακολουθεί.'] },
  { code: 'ro', name: 'Română', lines: ['Ajutați-mă, vă rog.', 'Chemați poliția.', 'Cineva mă urmărește.'] },
  { code: 'cs', name: 'Čeština', lines: ['Pomozte mi, prosím.', 'Zavolejte policii.', 'Někdo mě sleduje.'] },
  { code: 'hu', name: 'Magyar', lines: ['Kérem, segítsen!', 'Hívja a rendőrséget!', 'Valaki követ engem.'] },
  { code: 'sv', name: 'Svenska', lines: ['Snälla, hjälp mig.', 'Ring polisen.', 'Någon förföljer mig.'] },
  { code: 'da', name: 'Dansk', lines: ['Hjælp mig, vær sød.', 'Ring til politiet.', 'Nogen følger efter mig.'] },
  { code: 'no', name: 'Norsk', lines: ['Vær så snill, hjelp meg.', 'Ring politiet.', 'Noen følger etter meg.'] },
  { code: 'fi', name: 'Suomi', lines: ['Auttakaa minua, olkaa hyvä.', 'Soittakaa poliisi.', 'Joku seuraa minua.'] },
  { code: 'he', name: 'עברית', rtl: true, lines: ['בבקשה עזרו לי.', 'תתקשרו למשטרה.', 'מישהו עוקב אחריי.'] },
  { code: 'fa', name: 'فارسی', rtl: true, lines: ['لطفاً کمکم کنید.', 'به پلیس زنگ بزنید.', 'کسی دارد مرا تعقیب می‌کند.'] },
  { code: 'hi', name: 'हिन्दी', lines: ['कृपया मेरी मदद कीजिए।', 'पुलिस को बुलाइए।', 'कोई मेरा पीछा कर रहा है।'] },
  { code: 'zh', name: '中文', lines: ['请帮帮我。', '请报警。', '有人在跟踪我。'] },
  { code: 'ja', name: '日本語', lines: ['助けてください。', '警察を呼んでください。', '誰かにつけられています。'] },
  { code: 'ko', name: '한국어', lines: ['도와주세요.', '경찰을 불러 주세요.', '누군가 저를 따라오고 있어요.'] },
  { code: 'th', name: 'ไทย', lines: ['ช่วยด้วย', 'โปรดเรียกตำรวจ', 'มีคนกำลังตามฉัน'] },
  { code: 'vi', name: 'Tiếng Việt', lines: ['Xin hãy giúp tôi.', 'Hãy gọi cảnh sát.', 'Có người đang đi theo tôi.'] },
  { code: 'id', name: 'Bahasa Indonesia', lines: ['Tolong bantu saya.', 'Tolong panggil polisi.', 'Ada orang yang mengikuti saya.'] },
  { code: 'ms', name: 'Bahasa Melayu', lines: ['Tolong bantu saya.', 'Tolong panggil polis.', 'Ada orang yang mengikut saya.'] },
  { code: 'tl', name: 'Filipino', lines: ['Tulungan po ninyo ako.', 'Tumawag kayo ng pulis.', 'May sumusunod sa akin.'] },
  { code: 'sw', name: 'Kiswahili', lines: ['Tafadhali nisaidie.', 'Piga simu polisi.', 'Mtu ananifuata.'] },
];

// Langue principale par pays (sinon anglais).
const BY_COUNTRY: Record<string, string> = {
  FR: 'fr', BE: 'fr', LU: 'fr', MC: 'fr', SN: 'fr', CI: 'fr', ML: 'fr', BF: 'fr', NE: 'fr', GN: 'fr', BJ: 'fr', TG: 'fr', CM: 'fr', GA: 'fr', CG: 'fr', CD: 'fr', MG: 'fr', HT: 'fr', TD: 'fr', CF: 'fr', DJ: 'fr', KM: 'fr', RW: 'fr', BI: 'fr',
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', PE: 'es', CL: 'es', VE: 'es', EC: 'es', GT: 'es', CU: 'es', BO: 'es', DO: 'es', HN: 'es', PY: 'es', SV: 'es', NI: 'es', CR: 'es', PA: 'es', UY: 'es', GQ: 'es',
  PT: 'pt', BR: 'pt', AO: 'pt', MZ: 'pt', CV: 'pt', GW: 'pt', ST: 'pt', TL: 'pt',
  IT: 'it', SM: 'it', VA: 'it', DE: 'de', AT: 'de', CH: 'de', LI: 'de', NL: 'nl', SR: 'nl',
  MA: 'ar', DZ: 'ar', TN: 'ar', LY: 'ar', EG: 'ar', SD: 'ar', SA: 'ar', AE: 'ar', QA: 'ar', KW: 'ar', BH: 'ar', OM: 'ar', YE: 'ar', JO: 'ar', LB: 'ar', SY: 'ar', IQ: 'ar', PS: 'ar', MR: 'ar',
  TR: 'tr', RU: 'ru', BY: 'ru', KZ: 'ru', KG: 'ru', UA: 'uk', PL: 'pl', GR: 'el', CY: 'el', RO: 'ro', MD: 'ro', CZ: 'cs', HU: 'hu',
  SE: 'sv', DK: 'da', NO: 'no', FI: 'fi', IL: 'he', IR: 'fa', AF: 'fa', IN: 'hi',
  CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh', SG: 'en', JP: 'ja', KR: 'ko', TH: 'th', VN: 'vi', ID: 'id', MY: 'ms', BN: 'ms', PH: 'tl', KE: 'sw', TZ: 'sw', UG: 'sw',
};

export function phraseLangFor(country: string): PhraseLang {
  const code = BY_COUNTRY[country] ?? 'en';
  return PHRASES.find((p) => p.code === code) ?? PHRASES[1];
}
