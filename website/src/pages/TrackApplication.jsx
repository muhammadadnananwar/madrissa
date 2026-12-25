import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Award, CheckCircle2, Circle, FileText, Search } from 'lucide-react';
import Seo from '../components/Seo';
import { localize, useSite } from '../context/SiteContext';
import { PageHero } from '../components/common';
import { Input } from '../components/form';
import { Phrase, Spinner, StatusBadge } from '../components/ui';
import api, { errorMessage } from '../services/api';
import { formatDate, formatDateTime, titleCase } from '../utils/format';

const STATUS_HELP = {
  submitted: 'Your application has been received and is waiting for review.',
  under_review: 'The admissions office is reviewing your application.',
  test_scheduled: 'An entry test / interview has been scheduled. The admissions office will contact you with the date and time.',
  documents_required: 'Additional documents are required. Please read the remarks below.',
  approved: 'Congratulations! Your application has been approved. The admissions office will contact you about enrolment.',
  rejected: 'Unfortunately your application was not successful.',
  waitlisted: 'You are on the waiting list. You will be informed if a seat becomes available.',
  enrolled: 'You have been enrolled. Check your email for student portal credentials.',
};

/** Short names of the uploaded document kinds (AdmissionDocument.Kind on the server). */
const DOC_LABELS = {
  photo: 'Photograph',
  cnic: 'CNIC / B-Form',
  guardianCnic: 'Guardian CNIC',
  certificates: 'Certificates',
  matric: 'Matric',
  intermediate: 'Intermediate',
  bachelor: 'Bachelor',
  domicile: 'Domicile',
  other: 'Other',
};

export default function TrackApplication() {
  const { t, lang } = useSite();
  const [form, setForm] = useState({ applicationNumber: '', cnic: '' });
  const [raw, setResult] = useState(null);
  // kept as the server sent it, so a language switch re-picks the English or Urdu program / merit list title
  const result = raw && localize(raw, lang);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.applicationNumber.trim() || form.cnic.replace(/\D/g, '').length !== 13) {
      setError(t('Enter your application number and the 13-digit CNIC / B-Form number used in the application.'));
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/public/admissions/track', { applicationNumber: form.applicationNumber.trim(), cnic: form.cnic });
      setResult(data.data);
    } catch (ex) {
      setResult(null);
      setError(errorMessage(ex));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Seo title={t('Track Application')} description={t('Check the status of your UMS admission application.')} />
      <PageHero title={t('Track Your Application')} subtitle={t('Enter your application number and CNIC / B-Form number to view the latest status.')}
        crumbs={[{ label: t('Admissions'), to: '/admissions' }, { label: t('Track Application') }]} />
      <section className="section bg-surface pt-12">
        <div className="container-x grid gap-8 lg:grid-cols-5">
          <form onSubmit={submit} className="card h-fit space-y-5 p-8 lg:col-span-2" noValidate>
            <Input label={t('Application number')} required placeholder="UMS-2026-XXXXXX" dir="ltr" autoComplete="off" value={form.applicationNumber}
              onChange={(e) => setForm((f) => ({ ...f, applicationNumber: e.target.value.toUpperCase() }))} />
            <Input label={t('CNIC / B-Form number')} required placeholder="3520212345671" inputMode="numeric" value={form.cnic}
              onChange={(e) => setForm((f) => ({ ...f, cnic: e.target.value }))} />
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? <Spinner className="h-4 w-4" /> : <Search className="h-4 w-4" />} {t('Check status')}
            </button>
            <p className="text-xs text-slate-500"><Phrase text="Lost your application number? {link}." values={{ link: <Link to="/contact" className="font-semibold text-primary-700">{t('Contact the admissions office')}</Link> }} /></p>
          </form>

          <div className="lg:col-span-3">
            {result ? (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                <div className="bg-primary-900 p-8 text-white">
                  <p className="text-xs font-semibold uppercase tracking-widest text-gold-300">{t('Application')} <span dir="ltr">{result.applicationNumber}</span></p>
                  <h2 className="mt-2 text-3xl font-bold text-white">{result.name}</h2>
                  <p className="mt-1 text-primary-100">{[result.program?.title, result.session].filter(Boolean).join(' · ')}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <StatusBadge status={result.status} />
                    {result.aggregate != null && <span className="text-sm text-primary-100">{t('Aggregate:')} <b className="text-white">{result.aggregate}%</b></span>}
                  </div>
                </div>
                <div className="space-y-6 p-8">
                  <p className="text-slate-700">{t(STATUS_HELP[result.status])}</p>
                  {result.remarks && <div className="rounded-xl border-s-4 border-gold-400 bg-gold-50 p-4 text-sm text-slate-700"><b>{t('Remarks from admissions:')}</b> {result.remarks}</div>}
                  {result.merit && (
                    <div className="flex items-center gap-4 rounded-2xl bg-emerald-50 p-5">
                      <Award className="h-8 w-8 text-emerald-600" />
                      <div><p className="font-semibold text-emerald-800">{t('Listed in {title}', { title: result.merit.title })}</p><p className="text-sm text-emerald-700">{t('Merit position:')} #{result.merit.rank}</p></div>
                    </div>
                  )}
                  <div>
                    <h3 className="font-sans text-base font-semibold">{t('Timeline')}</h3>
                    <ol className="mt-4 space-y-4">
                      {result.timeline.map((h, i) => (
                        // eslint-disable-next-line react/no-array-index-key
                        <li key={i} className="flex gap-3">
                          {i === result.timeline.length - 1 ? <CheckCircle2 className="h-5 w-5 shrink-0 text-primary-600" /> : <Circle className="h-5 w-5 shrink-0 text-slate-300" />}
                          <div>
                            <p className="font-medium text-primary-900">{t(titleCase(h.status))}</p>
                            <p className="text-xs text-slate-500">{formatDateTime(h.at)}</p>
                            {h.remarks && <p className="text-sm text-slate-600">{t(h.remarks)}</p>}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h3 className="font-sans text-base font-semibold">{t('Documents received')}</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {result.documents.length ? result.documents.map((d, i) => (
                        // eslint-disable-next-line react/no-array-index-key
                        <span key={i} className="badge bg-slate-100 text-slate-700"><FileText className="h-3.5 w-3.5" />{t(DOC_LABELS[d.type] || titleCase(d.type))}</span>
                      )) : <span className="text-sm text-slate-500">{t('No documents on file')}</span>}
                    </div>
                  </div>
                  <p className="text-xs text-slate-400">{t('Submitted on')} {formatDate(result.submittedAt)}</p>
                </div>
              </motion.div>
            ) : (
              <div className="card flex h-full min-h-72 flex-col items-center justify-center p-10 text-center">
                <Search className="h-10 w-10 text-primary-200" />
                <p className="mt-4 font-semibold text-primary-900">{t('Your application status will appear here')}</p>
                <p className="mt-1 max-w-sm text-sm text-slate-500"><Phrase text="Haven’t applied yet? {link}." values={{ link: <Link to="/admissions/apply" className="font-semibold text-primary-700">{t('Start your application')}</Link> }} /></p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
