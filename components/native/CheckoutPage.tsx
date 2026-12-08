import { Container, Section } from '../Layout.tsx';
import { SiteHeader, SiteFooter } from '../site/SiteChrome.tsx';
import { nightcoreStrings } from '../../lib/ui-strings';
import { NightcoreEditor } from './NightcoreEditor.tsx';
import type { NativeRouteProps } from './registry.tsx';

function Copy({ text }: { text: string }) {
  return <>{text.split(/(\[[^\]]+\]\(\/[^)]*\))/g).map((part, index) => {
    const link = /^\[([^\]]+)\]\((\/[^)]*)\)$/.exec(part);
    return link ? <a key={index} href={link[2]}>{link[1]}</a> : part;
  })}</>;
}

export default function CheckoutPage({config, content}: NativeRouteProps) {
  return <>
    <SiteHeader config={config} />
    <main id="main">
      <div className="stage"><Container><div className="opening"><div><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></div></div></Container></div>
      <Container className="checkout-reading">
        {content.sections?.map(section => <Section key={section.id} id={section.id} title={section.title}>
          <p><Copy text={section.body ?? ''} /></p>
          {section.items?.map(item => typeof item !== 'string' && <div key={item.title}><h3>{item.title}</h3><p><Copy text={item.body ?? ''} /></p></div>)}
          {section.id === 'single-track' && <details className="checkout-editor"><summary>{nightcoreStrings.start}</summary><NightcoreEditor t={nightcoreStrings} initialFormat="mp3" /></details>}
        </Section>)}
      </Container>
    </main>
    <SiteFooter config={config} currentPath="/checkout/" />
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
