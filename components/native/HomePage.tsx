import { Container } from '../Layout';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { nightcoreStrings } from '../../lib/ui-strings';
import { NightcoreEditor } from './NightcoreEditor';
import type { NativeRouteProps } from './registry';

export default function HomePage({config,content}: NativeRouteProps) {
  return <>
    <SiteHeader config={config} />
    <main id="main">
      <div className="stage"><Container>
        <div className="opening"><div><h1>{content.h1}</h1><p>{content.heroText}</p></div></div>
        <NightcoreEditor t={nightcoreStrings} />
      </Container></div>
    </main>
    <SiteFooter config={config} currentPath="/" />
  </>;
}
