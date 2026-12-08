import { Container, Section } from '../Layout';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { CopyText } from './CopyText';
import type { NativeRouteProps } from './registry';

export default function TermsPage({ config, content }: NativeRouteProps) {
  return <><SiteHeader config={config} />
    <main id="main" className="policy terms-page">
      <div className="stage"><Container><h1>{content.h1}</h1><p>{content.heroText}</p></Container></div>
      <Container className="policy-sections terms-reading">
        {content.sections?.map(s => <Section key={s.id} id={s.id} title={s.title}><p><CopyText text={s.body} /></p></Section>)}
      </Container>
    </main><SiteFooter config={config} currentPath="/terms/" /></>;
}
