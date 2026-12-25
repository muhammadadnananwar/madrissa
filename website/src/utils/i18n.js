/**
 * UI strings in English and Urdu. Database content (news, programs...) comes in both languages from the API
 * (see localize() in SiteContext). Add keys here and use t('key') in components. English phrases can also be
 * keys: see i18n-phrases.js.
 */
import { URDU_PHRASES } from './i18n-phrases';

export const LANGS = ['en', 'ur'];
export const LANG_KEY = 'ums_lang';
export const isRtlLang = (lang) => lang === 'ur';

/**
 * Language for a visitor: the one they chose before, else the first of their browser languages we offer.
 * index.html runs the same rule before the page is drawn, so the first paint already has the right direction.
 */
export function initialLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (LANGS.includes(saved)) return saved;
  } catch { /* storage blocked */ }
  const prefs = typeof navigator === 'undefined' ? [] : navigator.languages || [navigator.language];
  for (const p of prefs) {
    const base = String(p || '').toLowerCase().split('-')[0];
    if (LANGS.includes(base)) return base;
  }
  return 'en';
}

// The active language for code outside React (API error messages, date formatting). SiteProvider sets it.
let current = 'en';
export const setCurrentLang = (lang) => { current = LANGS.includes(lang) ? lang : 'en'; };
export const getCurrentLang = () => current;

/** t('key') or t('English phrase', { name }) outside components. Missing Urdu falls back to English. */
export function translate(key, vars, lang = current) {
  if (key === undefined || key === null || key === '') return key ?? '';
  let s = translations[lang]?.[key] ?? translations.en[key] ?? key;
  if (vars && typeof s === 'string') Object.entries(vars).forEach(([k, v]) => { s = s.replaceAll(`{${k}}`, v ?? ''); });
  return s;
}

export const translations = {
  en: {
    home: 'Home', about: 'About', academics: 'Academics', admissions: 'Admissions', departments: 'Departments',
    campusLife: 'Campus Life', campuses: 'Our Campuses', newsEvents: 'News & Events', faculty: 'Faculty', contact: 'Contact',
    applyNow: 'Apply Now', explorePrograms: 'Explore Programs', studentPortal: 'Student Portal', staffLogin: 'Staff Login',
    search: 'Search', searchPlaceholder: 'Search programs, departments, news, faculty…', readMore: 'Read more', viewAll: 'View all',
    learnMore: 'Learn more', downloads: 'Download Center', trackApplication: 'Track Application', meritLists: 'Merit Lists',
    applyOnline: 'Apply Online', announcements: 'Announcements', upcomingEvents: 'Upcoming Events', latestNews: 'Latest News',
    featuredPrograms: 'Featured Programs', whyChoose: 'Why Choose UMS', campusGallery: 'Campus Gallery',
    testimonials: 'Student Voices', faq: 'Frequently Asked Questions', vcMessage: "Vice Chancellor's Message",
    quickLinks: 'Quick Links', contactUs: 'Contact Us', followUs: 'Follow Us', privacy: 'Privacy Policy', terms: 'Terms of Use',
    allRightsReserved: 'All rights reserved.', loading: 'Loading…', noResults: 'Nothing found', tryAgain: 'Try again',
    academicCalendar: 'Academic Calendar', examNotices: 'Examination Notices', overview: 'Overview', eligibility: 'Eligibility',
    duration: 'Duration', feeStructure: 'Fee Structure', requirements: 'Admission Requirements', programs: 'Programs',
    undergraduate: 'Undergraduate', graduate: 'Graduate', postgraduate: 'Postgraduate', diploma: 'Diploma', certificate: 'Certificate',
    all: 'All', send: 'Send Message', whatsapp: 'Chat on WhatsApp', language: 'اردو', logout: 'Log out', dashboard: 'Dashboard',
    introduction: 'Introduction', ourDepartments: 'Our Departments', events: 'Events', news: 'News',
    quran: 'Quran Studies', dars_nizami: 'Dars-e-Nizami', specialization: 'Takhassus', short_course: 'Short Courses', online: 'Online', rules: 'Rules & Regulations',
    // Admission form declarations (Urdu has a masculine and a feminine form: …F is used for female applicants)
    declareRules: 'I have read the Jamia’s rules & regulations and solemnly declare that I will abide by them.',
    declareRulesF: 'I have read the Jamia’s rules & regulations and solemnly declare that I will abide by them.',
    declareTrue: 'I solemnly declare that the information given above is completely correct.',
    declareTrueF: 'I solemnly declare that the information given above is completely correct.',
  },
  ur: {
    ...URDU_PHRASES,
    home: 'ہوم', about: 'تعارف', academics: 'تعلیمی پروگرام', admissions: 'داخلے', departments: 'شعبہ جات',
    campusLife: 'کیمپس لائف', campuses: 'ہمارے کیمپس', newsEvents: 'خبریں و تقریبات', faculty: 'اساتذہ', contact: 'رابطہ',
    applyNow: 'ابھی اپلائی کریں', explorePrograms: 'پروگرام دیکھیں', studentPortal: 'اسٹوڈنٹ پورٹل', staffLogin: 'اسٹاف لاگ اِن',
    search: 'تلاش', searchPlaceholder: 'پروگرام، شعبہ جات، خبریں، اساتذہ تلاش کریں…', readMore: 'مزید پڑھیں', viewAll: 'سب دیکھیں',
    learnMore: 'مزید جانیں', downloads: 'ڈاؤن لوڈ سینٹر', trackApplication: 'درخواست کی صورتحال', meritLists: 'میرٹ لسٹیں',
    applyOnline: 'آن لائن درخواست', announcements: 'اعلانات', upcomingEvents: 'آنے والی تقریبات', latestNews: 'تازہ ترین خبریں',
    featuredPrograms: 'نمایاں پروگرام', whyChoose: 'یو ایم ایس کیوں؟', campusGallery: 'کیمپس گیلری',
    testimonials: 'طلبہ کی رائے', faq: 'عمومی سوالات', vcMessage: 'وائس چانسلر کا پیغام',
    quickLinks: 'اہم روابط', contactUs: 'ہم سے رابطہ کریں', followUs: 'ہمیں فالو کریں', privacy: 'پرائیویسی پالیسی', terms: 'شرائط و ضوابط',
    allRightsReserved: 'جملہ حقوق محفوظ ہیں۔', loading: 'لوڈ ہو رہا ہے…', noResults: 'کچھ نہیں ملا', tryAgain: 'دوبارہ کوشش کریں',
    academicCalendar: 'تعلیمی کیلنڈر', examNotices: 'امتحانی نوٹسز', overview: 'جائزہ', eligibility: 'اہلیت',
    duration: 'دورانیہ', feeStructure: 'فیس اسٹرکچر', requirements: 'داخلے کی شرائط', programs: 'پروگرام',
    undergraduate: 'انڈر گریجویٹ', graduate: 'گریجویٹ', postgraduate: 'پوسٹ گریجویٹ', diploma: 'ڈپلومہ', certificate: 'سرٹیفکیٹ',
    all: 'تمام', send: 'پیغام بھیجیں', whatsapp: 'واٹس ایپ پر رابطہ', language: 'English', logout: 'لاگ آؤٹ', dashboard: 'ڈیش بورڈ',
    introduction: 'تعارف', ourDepartments: 'ہمارے شعبہ جات', events: 'تقریبات', news: 'خبریں',
    quran: 'تعلیم القرآن', dars_nizami: 'درسِ نظامی', specialization: 'تخصص', short_course: 'شارٹ کورسز', online: 'آن لائن', rules: 'قواعد و ضوابط',
    declareRules: 'میں نے جامعہ کے قواعد و ضوابط پڑھ لیے ہیں اور حلفیہ اقرار کرتا ہوں کہ ان کی پابندی کروں گا۔',
    declareRulesF: 'میں نے جامعہ کے قواعد و ضوابط پڑھ لیے ہیں اور حلفیہ اقرار کرتی ہوں کہ ان کی پابندی کروں گی۔',
    declareTrue: 'میں حلفیہ اقرار کرتا ہوں کہ اوپر دی گئی معلومات بالکل درست ہیں۔',
    declareTrueF: 'میں حلفیہ اقرار کرتی ہوں کہ اوپر دی گئی معلومات بالکل درست ہیں۔',
  },
};
