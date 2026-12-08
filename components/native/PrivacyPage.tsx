import { Container, Section } from '../Layout.tsx';
import { SiteHeader, SiteFooter } from '../site/SiteChrome.tsx';
import { CopyText } from './CopyText.tsx';
import type { NativeRouteProps } from './registry.tsx';

export default function PrivacyPage({ config, content }: NativeRouteProps) {
  return <><SiteHeader config={config} />
    <main id="main" className="policy privacy-page">
      <div className="stage"><Container><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></Container></div>
      <Container className="policy-index-layout">
        <aside><ul>{content.sections?.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}</ul></aside>
        <div className="policy-sections">{content.sections?.map(s => <Section key={s.id} id={s.id} title={s.title}><p><CopyText text={s.body} /></p></Section>)}</div>
      </Container>
    </main><SiteFooter config={config} currentPath="/privacy/" /></>;
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
