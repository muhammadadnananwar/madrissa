import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { translations } from '../utils/i18n';
import { setFormatLang } from '../utils/format';

const SiteContext = createContext(null);

const hasValue = (v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '');

/**
 * One language at a time: in Urdu every `field` is replaced by its `fieldUr` twin when that has a value
 * (otherwise the English text stays as a fallback). The `…Ur` keys are removed in both languages,
 * so components simply render `field`.
 */
export function localize(data, lang) {
  if (Array.isArray(data)) return data.map((v) => localize(v, lang));
  if (!data || typeof data !== 'object') return data;
  const out = {};
  Object.keys(data).forEach((k) => {
    if (k.endsWith('Ur') && k.length > 2 && k.slice(0, -2) in data) return;
    if (k.endsWith('Ur') && k.length > 2) {
      // an Urdu-only key without an English twin (e.g. generalRequirementsUr)
      const base = k.slice(0, -2);
      if (lang === 'ur' && hasValue(data[k])) out[base] = localize(data[k], lang);
      return;
    }
    const ur = data[`${k}Ur`];
    out[k] = localize(lang === 'ur' && hasValue(ur) ? ur : data[k], lang);
  });
  return out;
}
const LANG_KEY = 'ums_lang';

/** Provides public website settings + language (English / Urdu with RTL). */
export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [settingsError, setSettingsError] = useState(null);
  const [lang, setLangState] = useState(() => {
    let l = 'en';
    try { l = localStorage.getItem(LANG_KEY) || 'en'; } catch { /* ignore */ }
    setFormatLang(l);
    return l;
  });

  const loadSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/public/settings');
      setSettings(data.data);
      setSettingsError(null);
    } catch (e) {
      setSettingsError(e);
    }
  }, []);

  useEffect(() => { loadSettings(); }, [loadSettings]);

  useEffect(() => {
    document.documentElement.lang = lang;
    setFormatLang(lang);
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
  }, [lang]);

  /** t('key') or t('Any English phrase', { name: 'x' }): Urdu from the dictionary, English otherwise. */
  const t = useCallback((key, vars) => {
    let s = translations[lang]?.[key] ?? translations.en[key] ?? key;
    if (vars) Object.entries(vars).forEach(([k, v]) => { s = s.replaceAll(`{${k}}`, v ?? ''); });
    return s;
  }, [lang]);
  const toggleLang = useCallback(() => setLangState((l) => (l === 'en' ? 'ur' : 'en')), []);
  /** Returns the Urdu version of a field (e.g. titleUr) when the site is in Urdu and it exists. */
  const pick = useCallback((obj, field) => (lang === 'ur' && obj?.[`${field}Ur`]) || obj?.[field], [lang]);

  const localSettings = useMemo(() => localize(settings, lang), [settings, lang]);

  const value = useMemo(() => ({
    settings: localSettings, settingsError, reloadSettings: loadSettings, lang, setLang: setLangState, toggleLang, t, pick, isRtl: lang === 'ur',
  }), [localSettings, settingsError, loadSettings, lang, toggleLang, t, pick]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
