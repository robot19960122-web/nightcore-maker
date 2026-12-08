import { Container, Section } from '../Layout.tsx';
import { SiteHeader, SiteFooter } from '../site/SiteChrome.tsx';
import { CopyText } from './CopyText.tsx';
import { contactStrings } from '@/lib/ui-strings';
import ContactForm from './ContactForm.tsx';
import type { NativeRouteProps } from './registry.tsx';
export default function ContactPage({config, content}: NativeRouteProps) {
  return <><SiteHeader config={config} />
    <main id="main" className="contact-page"><Container>
      <div className="contact-grid">
        <div><h1>{content.h1}</h1><p><CopyText text={content.heroText}/></p><ContactForm strings={contactStrings}/></div>
        <aside>{content.sections?.map(section => <Section key={section.id} id={section.id} title={section.title}>
          <p><CopyText text={section.body}/></p>
          {section.items?.map((item, i) => typeof item === 'string' ? <p key={i}><CopyText text={item}/></p> : <div key={i}><h3>{item.title}</h3><p><CopyText text={item.body}/></p></div>)}
        </Section>)}</aside>
      </div>
    </Container></main><SiteFooter config={config} currentPath="/contact/" /></>;
}
