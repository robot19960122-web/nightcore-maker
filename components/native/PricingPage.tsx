import { Container, Section } from '../Layout.tsx';
import { SiteHeader, SiteFooter } from '../site/SiteChrome.tsx';
import { CopyText } from './CopyText.tsx';
import type { NativeRouteProps } from './registry.tsx';
import copy from '../../content/pricing.json';
import { pricingStrings as ui } from '../../lib/ui-strings';

export default function PricingPage({ config }: NativeRouteProps) {
  return <><SiteHeader config={config} /><main id="main"><Container>
    <div className="page-intro"><h1>{copy.h1}</h1><p>{copy.heroText}</p></div>
    <div className="pricing-content">{copy.sections.map(section => <Section key={section.id} id={section.id} title={section.title}>
      <p>{renderCopy(section.body)}</p>
      {section.items && <fieldset className="billing"><legend className="sr-only">{ui.period}</legend>
        <input type="radio" name="billing" id="monthly" defaultChecked /><label htmlFor="monthly">{ui.monthly}</label>
        <input type="radio" name="billing" id="yearly" /><label htmlFor="yearly">{ui.yearly}</label>
        <div className="plan-grid">{section.items.map((item, index) => {
          const cta = index === 0 ? copy.ctas[0] : undefined;
          const annual = index === 2 || index === 4;
          const maker = index === 1 || index === 2;
          const match = item.body.match(/^(\$[\d.]+)([^.;]*)(?:[.;] *)?(.*)$/);
          return <article key={item.title} className={`plan-tile ${index ? annual ? 'yearly-plan' : 'monthly-plan' : ''} ${maker ? 'recommended' : ''}`}>
            <h3>{item.title}</h3>
            {maker && <small>{ui.recommended}</small>}
            {match ? <><p className="plan-price"><strong>{match[1]}</strong>{match[2]}</p><p>{match[3]}</p></> : <p>{renderCopy(item.body)}</p>}
            {cta ? <a className="plan-action" href={cta.href}>{cta.label}</a> : <p>{copy.paidPlanStatus}</p>}
          </article>;
        })}</div>
      </fieldset>}
      {section.table && <div className="plan-overflow" tabIndex={0} role="region" aria-label={section.table.caption}><table><caption>{section.table.caption}</caption><thead><tr>{section.table.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead><tbody>{section.table.rows.map(({cells}) => <tr key={cells[0]}><th scope="row">{cells[0]}</th>{cells.slice(1).map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody></table></div>}
    </Section>)}
    <Section title={ui.faq}>{copy.faq.map(({question, answer}) => <details className="pricing-faq" key={question}><summary>{question}</summary><p><CopyText text={answer} /></p></details>)}</Section></div>
  </Container></main><SiteFooter config={config} /></>;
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
