import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, ChevronRight, Clock, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import Seo from '../components/Seo';
import { PageHero } from '../components/common';
import { SOCIAL_ICONS } from '../components/Footer';
import { Input, Select, Textarea } from '../components/form';
import { Reveal, Spinner } from '../components/ui';
import { useSite } from '../context/SiteContext';
import { useFetch } from '../hooks/useFetch';
import api, { errorMessage, fieldErrors } from '../services/api';
import { isPlaceholderText, mapsInLang } from '../utils/format';

const empty = { name: '', email: '', phone: '', subject: '', department: '', message: '' };

export default function Contact() {
  const { settings, t } = useSite();
  const { data: departments } = useFetch('/public/departments');
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const c = settings?.contact || {};
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const mapQuery = c.mapQuery || (!isPlaceholderText(c.address) && c.address ? `${c.address} ${c.city || ''}` : '');
  const whatsapp = String(settings?.whatsappNumber || '').replace(/\D/g, '');
  const social = Object.entries(settings?.social || {}).filter(([k, v]) => v && SOCIAL_ICONS[k]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = t('Please enter your name');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = t('Please enter a valid email');
    if (form.subject.trim().length < 3) errs.subject = t('Subject is required');
    if (form.message.trim().length < 10) errs.message = t('Message must be at least 10 characters');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      const { data } = await api.post('/public/contact', form);
      toast.success(t(data.message));
      setSent(true);
      setForm(empty);
    } catch (ex) {
      setErrors(fieldErrors(ex));
      toast.error(errorMessage(ex));
    } finally {
      setSending(false);
    }
  };

  const items = [
    [MapPin, t('Address'), [c.address, c.city && !String(c.address || '').includes(c.city) ? c.city : ''].filter(Boolean).join(', ')],
    [Phone, t('Phone'), c.phones?.length ? c.phones.map((p) => <span key={p} dir="ltr" className="me-3 inline-block">{p}</span>) : null],
    [Mail, t('Email'), c.emails?.length ? c.emails.map((e) => <span key={e} dir="ltr" className="me-3 inline-block break-all">{e}</span>) : null],
    [Clock, t('Office hours'), c.officeHours],
  ].filter(([, , v]) => v);

  return (
    <>
      <Seo title={t('Contact Us')} description={t('Get in touch with the University of Muhammadia Saifia.')} />
      <PageHero title={t('contactUs')} subtitle={t('Questions about admissions, programs or campus life? We\'re here to help.')} crumbs={[{ label: t('contact') }]} />
      <section className="section bg-surface pt-12">
        <div className="container-x grid gap-8 lg:grid-cols-5">
          <Reveal className="space-y-4 lg:col-span-2">
            {items.map(([Icon, label, value]) => (
              <div key={label} className="card flex gap-4 p-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-700 text-gold-300"><Icon className="h-5 w-5" /></span>
                <div><p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{label}</p><p className="mt-1 font-medium text-primary-900">{value}</p></div>
              </div>
            ))}
            {settings?.campuses?.length > 1 && (
              <Link to="/campuses" className="card flex items-center gap-4 p-6 transition hover:shadow-lift">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-400 text-primary-950"><Building2 className="h-5 w-5" /></span>
                <span className="flex-1"><span className="block font-semibold text-primary-900">{t('campuses')}</span>
                  <span className="text-sm text-slate-500">{settings.campuses.map((x) => x.name).join(' · ')} — {t('addresses & directions')}</span></span>
                <ChevronRight className="h-5 w-5 text-gold-500 rtl:rotate-180" />
              </Link>
            )}
            {whatsapp && (
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-4 p-6 transition hover:shadow-lift">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#25D366] text-white"><MessageCircle className="h-5 w-5" /></span>
                <span className="font-semibold text-primary-900">{t('whatsapp')}</span>
              </a>
            )}
            {social.length > 0 && (
              <div className="card p-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{t('followUs')}</p>
                <div className="mt-3 flex gap-2">
                  {social.map(([k, url]) => {
                    const Icon = SOCIAL_ICONS[k];
                    return <a key={k} href={url} target="_blank" rel="noopener noreferrer" aria-label={k} className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-700 transition hover:bg-primary-700 hover:text-white"><Icon className="h-4 w-4" /></a>;
                  })}
                </div>
              </div>
            )}
          </Reveal>

          <Reveal delay={0.1} className="card p-8 lg:col-span-3">
            {sent ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <CheckCircle2 className="h-14 w-14 text-emerald-500" />
                <h2 className="mt-4 text-2xl font-bold">{t('Message sent')}</h2>
                <p className="mt-2 text-slate-600">{t('Thank you for contacting us. Our team will respond as soon as possible.')}</p>
                <button type="button" className="btn-outline mt-6" onClick={() => setSent(false)}>{t('Send another message')}</button>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
                <h2 className="font-sans text-xl font-semibold sm:col-span-2">{t('Send us a message')}</h2>
                <Input label={t('Full name')} required value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
                <Input label={t('Email')} type="email" required value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
                <Input label={t('Phone')} type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
                <Select label={t('Department (optional)')} value={form.department} onChange={set('department')} placeholder={t('General inquiry')} options={(departments || []).map((d) => d.name)} />
                <Input label={t('Subject')} required className="sm:col-span-2" value={form.subject} onChange={set('subject')} error={errors.subject} />
                <Textarea label={t('Message')} required rows={6} className="sm:col-span-2" value={form.message} onChange={set('message')} error={errors.message} />
                <div className="sm:col-span-2">
                  <button type="submit" className="btn-primary" disabled={sending}>{sending ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />} {t('send')}</button>
                </div>
              </form>
            )}
          </Reveal>
        </div>
      </section>

      <section className="bg-white">
        {mapQuery ? (
          <iframe title={t('University location on Google Maps')} className="h-[26rem] w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
            src={mapsInLang(`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`)} />
        ) : (
          <div className="flex h-64 flex-col items-center justify-center gap-2 bg-primary-50 text-center text-primary-700">
            <MapPin className="h-8 w-8" />
            <p className="font-semibold">{t('Map will appear here')}</p>
            <p className="max-w-md text-sm text-slate-500">{t('Set the university location in Admin > Settings > Contact (“Map location”) to enable the Google Maps embed.')}</p>
          </div>
        )}
      </section>
    </>
  );
}
