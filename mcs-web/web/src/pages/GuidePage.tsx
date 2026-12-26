import { Link, Outlet, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import { stripLocale } from '../i18n/paths';

const sections = [
  ['/intro', 'nav.intro'],
  ['/manual', 'nav.manual'],
  ['/maintenance', 'nav.maintenance'],
  ['/authoring', 'nav.authoring'],
] as const;

export function GuidePage() {
  const { hrefFor, t } = useI18n();
  const current = stripLocale(useLocation().pathname).replace(/\/$/, '');

  return (
    <>
      <nav className="guide-switch" aria-label={t('nav.guide')}>
        {sections.map(([path, label]) => (
          <Link key={path} to={hrefFor(path)} aria-current={current === path ? 'page' : undefined}>
            {t(label)}
          </Link>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
