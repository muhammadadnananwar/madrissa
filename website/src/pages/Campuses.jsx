import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Navigation, Phone, Send } from 'lucide-react';
import Seo from '../components/Seo';
import { PageHero } from '../components/common';
import { AsyncBlock, Img, Reveal } from '../components/ui';
import { useSite } from '../context/SiteContext';
import { useFetch } from '../hooks/useFetch';

const FOR_STYLE = {
  male: 'bg-primary-700 text-white',
  female: 'bg-rose-600 text-white',
  both: 'bg-gold-400 text-primary-950',
};

function Detail({ icon: Icon, label, children }) {
  if (!children) return null;
  return (
    <div className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{label}</p>
        <div className="mt-0.5 break-words font-medium text-primary-900">{children}</div>
      </div>
    </div>
  );
}

const FOR_LABEL = { male: 'Baneen (boys)', female: 'Banaat (girls)', both: 'Baneen & Banaat (boys & girls)' };

function CampusCard({ campus: c, index }) {
  const { t } = useSite();
  const address = [c.address, c.city && !(c.address || '').toLowerCase().includes(c.city.toLowerCase()) ? c.city : '']
    .filter(Boolean).join(', ');
  return (
    <Reveal delay={0.05} className="card scroll-mt-28 overflow-hidden">
      <div id={`campus-${c.id}`} className="scroll-mt-28" />
      <div className={`grid lg:grid-cols-2 ${index % 2 ? 'lg:[&>*:first-child]:order-2' : ''}`}>
        <div>
          <div className="relative h-64 overflow-hidden sm:h-72">
            <Img src={c.photo} alt={c.name} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-primary-950/80 via-primary-950/10 to-transparent" />
            <span className={`badge absolute start-4 top-4 font-semibold ${FOR_STYLE[c.campusFor] || FOR_STYLE.both}`}>{t(FOR_LABEL[c.campusFor] || FOR_LABEL.both)}</span>
            <div className="absolute bottom-0 start-0 p-6">
              <h2 className="font-display text-3xl font-bold text-white">{c.name}</h2>
              {c.area && <p className="mt-1 flex items-center gap-1.5 text-sm text-gold-200"><MapPin className="h-4 w-4" />{c.area}{c.city ? `, ${c.city}` : ''}</p>}
            </div>
          </div>
          <div className="space-y-5 p-6 sm:p-8">
            {c.description && <p className="leading-relaxed text-slate-600">{c.description}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Detail icon={MapPin} label={t('Address')}>{address}</Detail>
              <Detail icon={Phone} label={t('Phone')}>{c.phone && <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className="hover:text-gold-600" dir="ltr">{c.phone}</a>}</Detail>
              <Detail icon={Mail} label={t('Email')}>{c.email && <a href={`mailto:${c.email}`} className="hover:text-gold-600">{c.email}</a>}</Detail>
              <Detail icon={Clock} label={t('Office hours')}>{c.officeHours}</Detail>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <a href={c.directionsUrl} target="_blank" rel="noopener noreferrer" className="btn-primary"><Navigation className="h-4 w-4" /> {t('Get directions')}</a>
              <Link to={`/admissions/apply?campus=${c.id}`} className="btn-outline"><Send className="h-4 w-4" /> {t('Apply to this campus')}</Link>
            </div>
          </div>
        </div>
        <div className="min-h-[20rem] bg-surface">
          <iframe title={`${c.name} — ${t('Google Maps')}`} className="h-full min-h-[20rem] w-full border-0" loading="lazy"
            referrerPolicy="no-referrer-when-downgrade" src={c.mapEmbedUrl} />
        </div>
      </div>
    </Reveal>
  );
}

export default function Campuses() {
  const { t } = useSite();
  const { data, loading, error, reload } = useFetch('/public/branches');
  return (
    <>
      <Seo title={t('campuses')} description={t('Campuses of the University of Muhammadia Saifia: locations, contact details and directions.')} />
      <PageHero title={t('campuses')} subtitle={t('Find the campus nearest to you — separate campuses and sections for Baneen (boys) and Banaat (girls).')}
        crumbs={[{ label: t('about'), to: '/about' }, { label: t('campuses') }]} />
      <section className="section bg-surface pt-12">
        <div className="container-x space-y-10">
          <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ title: t('No campuses listed yet') }}>
            {data?.map((c, i) => <CampusCard key={c.id} campus={c} index={i} />)}
          </AsyncBlock>
        </div>
      </section>
    </>
  );
}
