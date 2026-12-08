'use client';
import { useRef, useState, type FormEvent } from 'react';
import type { contactStrings } from '@/lib/ui-strings';
export default function ContactForm({ strings }: { strings: typeof contactStrings }) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus('');
    const form = event.currentTarget;
    try {
      const data = Object.fromEntries(new FormData(form));
      const response = await fetch('/api/_site/contact', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)});
      if (response.status === 201 && (await response.json()).accepted === true) { form.reset(); setStatus(strings.sent); }
      else setStatus(response.status === 429 ? strings.limited : strings.failed);
    } catch { setStatus(strings.failed); }
    finally { lock.current = false; setBusy(false); }
  }
  return <form className="contact-form" data-shipsite-contact onSubmit={send} aria-busy={busy}>
    <label>{strings.email}<input type="email" name="email" autoComplete="email" maxLength={254} required readOnly={busy}/></label>
    <label>{strings.message}<textarea name="message" rows={6} maxLength={4000} required readOnly={busy}/></label>
    <button className="primary" type="submit" disabled={busy}>{busy ? strings.sending : strings.send}</button>
    <p data-shipsite-status role="status" aria-live="polite">{status}</p>
  </form>;
}
