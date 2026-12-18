import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import { IntroPage } from './IntroPage';
import { ManualPage } from './ManualPage';

export function GuidePage() {
  const { hrefFor, t } = useI18n();
  const location = useLocation();
  const intro = /\/intro\/?$/.test(location.pathname);

  return (
    <>
      <nav className="guide-switch" aria-label={t('nav.guide')}>
        <Link to={hrefFor('/intro')} aria-current={intro ? 'page' : undefined}>{t('nav.intro')}</Link>
        <Link to={hrefFor('/manual')} aria-current={!intro ? 'page' : undefined}>{t('nav.manual')}</Link>
      </nav>
      {intro ? <IntroPage /> : <ManualPage />}
    </>
  );
}
