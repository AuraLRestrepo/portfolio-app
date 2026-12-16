import { useEffect, useState } from 'react';
import bundledContent from '../data/content.js';

const LANG_KEY = 'portfolio_lang';
const VISIT_KEY = 'portfolio_visit_counted';

function initialLanguage() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch { /* almacenamiento bloqueado: se usa el idioma del navegador */ }
  return (navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function useLanguage() {
  const [lang, setLang] = useState(initialLanguage);
  const change = (next) => {
    setLang(next);
    try { localStorage.setItem(LANG_KEY, next); } catch { /* sin almacenamiento */ }
  };
  return [lang, change];
}

// Empieza con el contenido incluido en el código (no hay pantalla vacía) y lo reemplaza por el de MongoDB si la API responde.
export function useContent() {
  const [content, setContent] = useState(bundledContent);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/content', { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (data?.content?.projects) setContent(data.content); })
      .catch(() => { /* se queda con el contenido incluido */ });
    return () => controller.abort();
  }, []);
  return content;
}

// Cuenta una visita por sesión del navegador y devuelve el total (o null si la API no está disponible).
export function useVisits() {
  const [visits, setVisits] = useState(null);
  useEffect(() => {
    let counted = false;
    try { counted = sessionStorage.getItem(VISIT_KEY) === '1'; } catch { /* sin sesión */ }
    fetch('/api/visits', { method: counted ? 'GET' : 'POST' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (typeof data?.visits === 'number') setVisits(data.visits);
        if (!counted) { try { sessionStorage.setItem(VISIT_KEY, '1'); } catch { /* sin sesión */ } }
      })
      .catch(() => {});
  }, []);
  return visits;
}

export function useActiveSection(ids) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const update = () => {
      const y = window.scrollY + 80;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) current = id;
      }
      // Al llegar al final de la página gana la última sección aunque su borde superior no alcance a subir.
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setActive(atBottom ? ids[ids.length - 1] : current);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => window.removeEventListener('scroll', update);
  }, [ids.join('|')]);
  return active;
}
