import { Container, Section } from '../Layout';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { CopyText } from './CopyText';
import type { NativeRouteProps } from './registry';

export default function RefundPage({ config, content }: NativeRouteProps) {
  return <><SiteHeader config={config} />
    <main id="main" className="policy refund-page">
      <Container className="refund-reading">
        <header><h1>{content.h1}</h1><p>{content.heroText}</p></header>
        <div className="policy-sections">{content.sections?.map(s => <Section key={s.id} id={s.id} title={s.title}><p><CopyText text={s.body} /></p></Section>)}</div>
      </Container>
    </main><SiteFooter config={config} currentPath="/refund/" /></>;
}
