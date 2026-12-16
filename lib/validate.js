// Validación estricta de la entrada del formulario de contacto.
// Solo acepta strings: así nunca llega un objeto tipo {"$ne": null} a una consulta de MongoDB.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export const LIMITS = Object.freeze({
  nameMin: 2, nameMax: 80,
  emailMax: 120,
  messageMin: 10, messageMax: 2000,
});

function cleanText(value) {
  return value.replace(CONTROL_CHARS, '').trim();
}

export function validateContactInput(input) {
  const errors = {};
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: { body: 'invalid_body' } };
  }

  for (const field of ['name', 'email', 'message']) {
    if (typeof input[field] !== 'string') errors[field] = 'required';
  }
  if (input.website !== undefined && typeof input.website !== 'string') errors.website = 'invalid';
  if (Object.keys(errors).length) return { ok: false, errors };

  const name = cleanText(input.name);
  const email = cleanText(input.email).toLowerCase();
  const message = cleanText(input.message);
  const lang = input.lang === 'en' ? 'en' : 'es';

  if (name.length < LIMITS.nameMin || name.length > LIMITS.nameMax) errors.name = 'length';
  if (email.length > LIMITS.emailMax || !EMAIL_PATTERN.test(email)) errors.email = 'invalid';
  if (message.length < LIMITS.messageMin || message.length > LIMITS.messageMax) errors.message = 'length';

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, email, message, lang }, honeypot: (input.website || '').trim() !== '' };
}
