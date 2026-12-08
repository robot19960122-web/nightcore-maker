import { Container, Section } from '../Layout';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { nightcoreStrings } from '../../lib/ui-strings';
import { NightcoreEditor } from './NightcoreEditor';
import type { NativeRouteProps } from './registry';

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
      <div className="stage"><Container><div className="opening"><div><h1>{content.h1}</h1><p>{content.heroText}</p></div></div></Container></div>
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
