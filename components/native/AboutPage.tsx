import { Container, Section } from '../Layout.tsx';
import { SiteHeader, SiteFooter } from '../site/SiteChrome.tsx';
import { CopyText } from './CopyText.tsx';
import type { NativeRouteProps } from './registry.tsx';

export default function AboutPage({ config, content }: NativeRouteProps) {
  return <>
    <SiteHeader config={config} />
    <main id="main" className="about-page">
      <section className="stage" data-copy="opening">
        <Container><div className="opening"><div><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></div></div></Container>
      </section>
      <Container className="about-reading">
        {content.sections?.map(section => <Section key={section.id} id={section.id} title={section.title}>
          <p><CopyText text={section.body} /></p>
          {!!section.items?.length && <ul className="about-notes">
            {section.items.map((item, index) => <li key={index}>
              {typeof item === 'string' ? <CopyText text={item} /> : <><h3>{item.title}</h3><p><CopyText text={item.body} /></p></>}
            </li>)}
          </ul>}
        </Section>)}
      </Container>
    </main>
    <SiteFooter config={config} currentPath="/about/" />
  </>;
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
