import { Container, Section } from '../Layout';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { CopyText } from './CopyText';
import type { NativeRouteProps } from './registry';

export default function AboutPage({ config, content }: NativeRouteProps) {
  return <>
    <SiteHeader config={config} />
    <main id="main" className="about-page">
      <section className="stage" data-copy="opening">
        <Container><div className="opening"><div><h1>{content.h1}</h1><p>{content.heroText}</p></div></div></Container>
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
