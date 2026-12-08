'use client';

import { usePathname } from 'next/navigation';
import { Header, Footer } from '../Layout.tsx';
import type { SiteConfig } from '../../lib/site-config';
import { chromeStrings as t } from '../../lib/ui-strings';

type ChromeProps = { config: SiteConfig; currentPath?: string };

const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';

export function SiteHeader({config}: Pick<ChromeProps, 'config'>) {
  const currentPath = normalizePath(usePathname() ?? '/');
  const home = config.nav.find(link => link.href === '/');
  return <><a className="skip-link" href="#main">{t.skip}</a><Header className="site-header" menuLabel={t.menu} brand={<a className="site-brand" href="/" aria-current={currentPath === '/' ? 'page' : undefined}>{config.brandLogo && <img src={config.brandLogo} alt="" width="26" height="26" />}{home?.label}</a>} links={config.nav.filter(link => link.href !== '/').map(link => <a key={link.href} href={link.href} aria-current={normalizePath(link.href) === currentPath ? 'page' : undefined}>{link.label}</a>)} /></>;
}

export function SiteFooter({config,currentPath}: ChromeProps) {
  return <Footer className="site-footer" smallprint={config.footerNote}>{config.footerGroups?.map(group => <div key={group.title}><h2>{group.title}</h2><ul>{group.links.map(link => <li key={link.href}><a href={link.href} aria-current={link.href === currentPath ? 'page' : undefined}>{link.label}</a></li>)}</ul></div>)}</Footer>;
}
