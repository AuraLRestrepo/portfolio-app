import { useState } from 'react';
import { FORM_LIMITS } from './ui.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateForm(values) {
  const errors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const message = values.message.trim();
  if (name.length < FORM_LIMITS.nameMin || name.length > FORM_LIMITS.nameMax) errors.name = true;
  if (email.length > FORM_LIMITS.emailMax || !EMAIL_PATTERN.test(email)) errors.email = true;
  if (message.length < FORM_LIMITS.messageMin || message.length > FORM_LIMITS.messageMax) errors.message = true;
  return errors;
}

export default function ContactForm({ lang, text }) {
  const [values, setValues] = useState({ name: '', email: '', message: '', website: '' });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ phase: 'idle' }); // idle | sending | ok | failed | limited

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: false }));
  };

  async function submit(event) {
    event.preventDefault();
    if (state.phase === 'sending') return;
    const found = validateForm(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    setState({ phase: 'sending' });
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, lang }),
      });
      if (response.status === 201 || response.status === 200) {
        setValues({ name: '', email: '', message: '', website: '' });
        setState({ phase: 'ok' });
      } else if (response.status === 429) {
        setState({ phase: 'limited' });
      } else {
        setState({ phase: 'failed' });
      }
    } catch {
      setState({ phase: 'failed' });
    }
  }

  const sending = state.phase === 'sending';
  const statusText = { ok: text.ok, failed: text.failed, limited: text.limited }[state.phase];

  return (
    <form className="contact-form" onSubmit={submit} noValidate aria-label={text.title}>
      <div className="field" data-invalid={Boolean(errors.name)}>
        <label htmlFor="contact-name">{text.name}</label>
        <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={FORM_LIMITS.nameMax}
          value={values.name} onChange={update('name')} aria-invalid={Boolean(errors.name)} aria-describedby="err-name" />
        <span className="field-error" id="err-name" role="alert">{errors.name ? text.errors.name : ''}</span>
      </div>

      <div className="field" data-invalid={Boolean(errors.email)}>
        <label htmlFor="contact-email">{text.email}</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={FORM_LIMITS.emailMax}
          value={values.email} onChange={update('email')} aria-invalid={Boolean(errors.email)} aria-describedby="err-email" />
        <span className="field-error" id="err-email" role="alert">{errors.email ? text.errors.email : ''}</span>
      </div>

      <div className="field" data-invalid={Boolean(errors.message)}>
        <label htmlFor="contact-message">{text.message}</label>
        <textarea id="contact-message" name="message" maxLength={FORM_LIMITS.messageMax}
          value={values.message} onChange={update('message')} aria-invalid={Boolean(errors.message)} aria-describedby="err-message" />
        <span className="field-hint">{values.message.length}/{FORM_LIMITS.messageMax}</span>
        <span className="field-error" id="err-message" role="alert">{errors.message ? text.errors.message : ''}</span>
      </div>

      {/* Campo trampa para bots: las personas no lo ven ni lo alcanzan con el teclado */}
      <div className="hp-field" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off"
          value={values.website} onChange={update('website')} />
      </div>

      <div className="form-actions">
        <button className="btn-send" type="submit" disabled={sending}>{sending ? text.sending : text.send}</button>
        <span className={`form-status ${state.phase === 'ok' ? 'ok' : 'err'}`} role="status" aria-live="polite">{statusText || ''}</span>
      </div>
    </form>
  );
}
