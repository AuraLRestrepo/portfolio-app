// Textos de la interfaz (los textos del portafolio viven en data/content.js y en MongoDB).
export const UI = {
  es: {
    nav: { projects: 'Proyectos', design: 'Diseño UX/UI', training: 'Formación', contact: 'Contacto' },
    links: { github: 'GitHub', design: 'Portafolio Diseño', contact: 'Contacto' },
    sections: { projects: 'Proyectos en GitHub', design: 'Diseño UX/UI', training: 'Cursos & Certificaciones', contact: 'Contacto' },
    moreRepos: 'Ver todos los repositorios en GitHub →',
    status: { done: '✓ Completado', formal: '✓ Completado', cert: '✓ Completado', progress: '● En curso' },
    aws: {
      certBy: 'Certificación de la', cityHall: 'Alcaldía de Medellín',
      partners: '· Secretaría de Ciencia, Tecnología e Innovación, en alianza con AWS · EntrenaQ Colombia · TIDWIT.',
      includes: 'Incluye insignia', badge: 'AWS AI Fundamentals', details: '(TIDWIT) · Julio 15, 2026 · 8 h 30 min',
    },
    contact: {
      title: 'Hablemos', intro: 'Cuéntame sobre la vacante o el proyecto. Te respondo al correo que dejes aquí.',
      name: 'Nombre', email: 'Correo electrónico', message: 'Mensaje', send: 'Enviar mensaje', sending: 'Enviando…',
      ok: '¡Gracias! Recibí tu mensaje y te responderé pronto.',
      errors: { name: 'Escribe tu nombre (mínimo 2 caracteres).', email: 'Escribe un correo válido.', message: 'El mensaje debe tener entre 10 y 2000 caracteres.' },
      failed: 'No pude enviar el mensaje. Inténtalo de nuevo en unos minutos.',
      limited: 'Ya enviaste varios mensajes seguidos. Inténtalo de nuevo dentro de una hora.',
    },
    footerVisits: (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'visita' : 'visitas'}`,
    langLabel: 'Idioma / Language',
  },
  en: {
    nav: { projects: 'Projects', design: 'UX/UI Design', training: 'Training', contact: 'Contact' },
    links: { github: 'GitHub', design: 'Design Portfolio (Spanish)', contact: 'Contact' },
    sections: { projects: 'GitHub Projects', design: 'UX/UI Design', training: 'Courses & Certifications', contact: 'Contact' },
    moreRepos: 'See all repositories on GitHub →',
    status: { done: '✓ Completed', formal: '✓ Completed', cert: '✓ Completed', progress: '● In progress' },
    aws: {
      certBy: 'Certification from the', cityHall: 'Medellín City Hall',
      partners: '· Secretariat of Science, Technology and Innovation, in partnership with AWS · EntrenaQ Colombia · TIDWIT.',
      includes: 'Includes badge', badge: 'AWS AI Fundamentals', details: '(TIDWIT) · July 15, 2026 · 8 h 30 min',
    },
    contact: {
      title: "Let's talk", intro: "Tell me about the role or project. I'll reply to the email you leave here.",
      name: 'Name', email: 'Email', message: 'Message', send: 'Send message', sending: 'Sending…',
      ok: "Thank you! I got your message and will reply soon.",
      errors: { name: 'Enter your name (at least 2 characters).', email: 'Enter a valid email.', message: 'The message must be between 10 and 2000 characters.' },
      failed: "I couldn't send the message. Please try again in a few minutes.",
      limited: 'You sent several messages in a row. Please try again in an hour.',
    },
    footerVisits: (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'visit' : 'visits'}`,
    langLabel: 'Idioma / Language',
  },
};

export const FORM_LIMITS = { nameMin: 2, nameMax: 80, emailMax: 120, messageMin: 10, messageMax: 2000 };
