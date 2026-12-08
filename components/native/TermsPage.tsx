import { Container, Section } from '../Layout.tsx';
import { SiteHeader, SiteFooter } from '../site/SiteChrome.tsx';
import { CopyText } from './CopyText.tsx';
import type { NativeRouteProps } from './registry.tsx';

export default function TermsPage({ config, content }: NativeRouteProps) {
  return <><SiteHeader config={config} />
    <main id="main" className="policy terms-page">
      <div className="stage"><Container><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></Container></div>
      <Container className="policy-sections terms-reading">
        {content.sections?.map(s => <Section key={s.id} id={s.id} title={s.title}><p><CopyText text={s.body} /></p></Section>)}
      </Container>
    </main><SiteFooter config={config} currentPath="/terms/" /></>;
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
