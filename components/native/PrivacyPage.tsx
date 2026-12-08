import { Container, Section } from '../Layout';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { CopyText } from './CopyText';
import type { NativeRouteProps } from './registry';

export default function PrivacyPage({ config, content }: NativeRouteProps) {
  return <><SiteHeader config={config} />
    <main id="main" className="policy privacy-page">
      <div className="stage"><Container><h1>{content.h1}</h1><p>{content.heroText}</p></Container></div>
      <Container className="policy-index-layout">
        <aside><ul>{content.sections?.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}</ul></aside>
        <div className="policy-sections">{content.sections?.map(s => <Section key={s.id} id={s.id} title={s.title}><p><CopyText text={s.body} /></p></Section>)}</div>
      </Container>
    </main><SiteFooter config={config} currentPath="/privacy/" /></>;
}
