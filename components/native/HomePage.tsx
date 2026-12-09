import { Container } from '../Layout.tsx';
import { SiteHeader, SiteFooter } from '../site/SiteChrome.tsx';
import { nightcoreStrings } from '../../lib/ui-strings';
import { NightcoreEditor } from './NightcoreEditor.tsx';
import type { NativeRouteProps } from './registry.tsx';

export default function HomePage({config,content}: NativeRouteProps) {
  return <>
    <SiteHeader config={config} />
    <main id="main">
      <div className="stage"><Container>
        <div className="opening"><div><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></div></div>
        <NightcoreEditor t={nightcoreStrings} />
      </Container></div>
      {content.sections.map(section => (
        <section id={section.id} key={section.id} className="ss-section" data-reading>
          <Container>
            <div className="ss-flow">
              <h2>{renderCopy(section.title)}</h2>
              <p>{renderCopy(section.body)}</p>
            </div>
            {section.steps && <ol className="ss-points" role="list">
              {section.steps.map(step => <li key={step.title}>
                <div className="ss-point">
                  <h3>{renderCopy(step.title)}</h3>
                  <p>{renderCopy(step.body)}</p>
                </div>
              </li>)}
            </ol>}
            {section.items && <ul className="ss-points" role="list">
              {section.items.map(item => <li key={item.title}>
                <div className="ss-point">
                  <h3>{renderCopy(item.title)}</h3>
                  <p>{renderCopy(item.body)}</p>
                </div>
              </li>)}
            </ul>}
            {section.id === 'closing' && <div className="ss-closing-action">
              <a className="button primary" href="#tool">{content.ctas.find(cta => cta.href === '#tool' || cta.href === '/#tool')?.label ?? 'Back to the tool'}</a>
            </div>}
          </Container>
        </section>
      ))}
    </main>
    <SiteFooter config={config} currentPath="/" />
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
