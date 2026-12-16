import { useEffect } from 'react';
import { UI } from './ui.js';
import { useLanguage, useContent, useVisits, useActiveSection } from './hooks.js';
import ContactForm from './ContactForm.jsx';
import { GithubIcon, NotionIcon, MailIcon, FaceIcon, BookIcon } from './icons.jsx';

const SECTION_IDS = ['github', 'diseno', 'formacion', 'contacto'];
const pick = (field, lang) => (field && typeof field === 'object' ? field[lang] : field);

function Chip({ chip }) {
  return <span className={`tech-chip ${chip.primary ? 'tc-primary' : 'tc-gray'}`}>{chip.label}</span>;
}

function SectionHead({ children }) {
  return (
    <div className="sec-head">
      <div className="sec-dot" />
      <h2 className="sec-title">{children}</h2>
      <div className="sec-rule" />
    </div>
  );
}

function CategoryHead({ dot, label }) {
  return (
    <div className="cat-head">
      <div className={`cat-dot ${dot || ''}`.trim()} />
      <span className="cat-lbl">{label}</span>
      <div className="cat-rule" />
    </div>
  );
}

function CourseCard({ item, cardClass, lang, statusText }) {
  const chipClass = item.status === 'progress' ? 'progress' : item.status;
  return (
    <div className={`card ${cardClass || ''}`.trim()}>
      <div className="card-top">
        <span className="card-name">{pick(item.name, lang)}</span>
        <span className={`chip ${chipClass}`}>{statusText[item.status]}</span>
      </div>
      <div className="card-meta">
        {item.provider && <span className="meta-p">{item.provider}</span>}
        {item.info && <><span className="meta-dt" /><span className="meta-i">{pick(item.info, lang)}</span></>}
        {item.year && <span className="meta-y">{pick(item.year, lang)}</span>}
      </div>
    </div>
  );
}

function AwsBlock({ aws, lang, text }) {
  const a = text.aws;
  return (
    <div className="cat-block">
      <CategoryHead dot="gold" label={pick(aws.label, lang)} />
      <div className="aws-banner">
        <div className="aws-badge">{aws.badge[0]}<br />{aws.badge[1]}</div>
        <div className="aws-banner-text">
          <strong>{pick(aws.titleText, lang)}</strong><br />
          {a.certBy} <strong>{a.cityHall}</strong> {a.partners}<br />
          {a.includes} <em>{a.badge}</em> {a.details}
        </div>
      </div>
      <div className="sub-certs">
        {aws.subCerts.map((cert) => (
          <div className="sub-cert" key={cert.name.es}>
            <span className="sub-cert-name">{pick(cert.name, lang)}</span>
            <span className="sub-cert-meta">{pick(cert.meta, lang)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LangSwitch({ lang, setLang, label, placement }) {
  return (
    <div className={`lang-switch lang-switch--${placement}`} role="group" aria-label={label}>
      <button className="lang-btn" type="button" data-lang="es" aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
      <button className="lang-btn" type="button" data-lang="en" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useLanguage();
  const content = useContent();
  const visits = useVisits();
  const active = useActiveSection(SECTION_IDS);
  const text = UI[lang];
  const { profile, projects, design, courses } = content;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = pick(content.meta.title, lang);
  }, [lang, content]);

  // La categoría de AWS va en la posición donde está en el orden original de la formación.
  const awsIndex = courses.order.indexOf(courses.aws.label.es);

  const categoryBlocks = courses.categories.map((category) => (
    <div className="cat-block" key={category.label.es}>
      <CategoryHead dot={category.dot} label={pick(category.label, lang)} />
      <div className="course-grid">
        {category.items.map((item) => (
          <CourseCard key={item.name.es} item={item} cardClass={category.cardClass} lang={lang} statusText={text.status} />
        ))}
      </div>
    </div>
  ));
  const nonAwsBefore = courses.order.slice(0, awsIndex).length;
  const trainingBlocks = [
    ...categoryBlocks.slice(0, nonAwsBefore),
    <AwsBlock key="aws" aws={courses.aws} lang={lang} text={text} />,
    ...categoryBlocks.slice(nonAwsBefore),
  ];

  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <LangSwitch lang={lang} setLang={setLang} label={text.langLabel} placement="header" />
          <div className="eyebrow"><div className="eyebrow-rule" /><span className="eyebrow-lbl">{pick(profile.eyebrow, lang)}</span></div>
          <h1 className="hdr-name">{profile.name}</h1>
          <p className="hdr-role">{profile.role}</p>
          <p className="hdr-desc">{pick(profile.desc, lang)}</p>
          <div className="hdr-links">
            <a className="hdr-link" href={profile.links.github} target="_blank" rel="noopener noreferrer"><GithubIcon />{text.links.github}</a>
            <a className="hdr-link" href={profile.links.designPortfolio} target="_blank" rel="noopener noreferrer"><NotionIcon />{text.links.design}</a>
            <a className="hdr-link" href="#contacto"><MailIcon />{text.links.contact}</a>
          </div>
        </div>
        <div className="hdr-bar" />
      </header>

      <nav className="site-nav" aria-label="Principal">
        <div className="wrap">
          <div className="nav-inner">
            <a className={`nav-item ${active === 'github' ? 'active' : ''}`} href="#github"><GithubIcon size={13} />{text.nav.projects}</a>
            <a className={`nav-item ${active === 'diseno' ? 'active' : ''}`} href="#diseno"><FaceIcon />{text.nav.design}</a>
            <a className={`nav-item ${active === 'formacion' ? 'active' : ''}`} href="#formacion"><BookIcon />{text.nav.training}</a>
            <a className={`nav-item ${active === 'contacto' ? 'active' : ''}`} href="#contacto"><MailIcon size={13} />{text.nav.contact}</a>
            <LangSwitch lang={lang} setLang={setLang} label={text.langLabel} placement="nav" />
          </div>
        </div>
      </nav>

      <main>
        <section className="section" id="github">
          <div className="wrap">
            <SectionHead>{text.sections.projects}</SectionHead>
            <div className="proj-grid">
              {projects.map((project) => (
                <a className="proj-card" key={project.id} href={project.href} target="_blank" rel="noopener noreferrer">
                  <div className="proj-top"><span className="proj-name">{pick(project.name, lang)}</span><span className="proj-arrow" aria-hidden="true">↗</span></div>
                  <p className="proj-desc">{pick(project.desc, lang)}</p>
                  <div className="tech-row">{project.chips.map((chip) => <Chip key={chip.label} chip={chip} />)}</div>
                  <div className="lang-row"><span className="lang-dot" style={{ background: project.language.color }} />{project.language.name}</div>
                </a>
              ))}
            </div>
            <a className="gh-more-link" href={profile.links.github} target="_blank" rel="noopener noreferrer">{text.moreRepos}</a>
          </div>
        </section>

        <section className="section" id="diseno">
          <div className="wrap">
            <SectionHead>{text.sections.design}</SectionHead>
            <div className="design-grid">
              <a className="design-featured" href={design.featured.href} target="_blank" rel="noopener noreferrer">
                <div className="df-text">
                  <p className="df-eyebrow">{pick(design.featured.eyebrow, lang)}</p>
                  <h3 className="df-title">{pick(design.featured.title, lang)}</h3>
                  <p className="df-desc">{pick(design.featured.desc, lang)}</p>
                  <span className="df-cta">{pick(design.featured.cta, lang)}</span>
                </div>
                <div className="df-icon" aria-hidden="true">🎨</div>
              </a>
              {design.projects.map((project) => (
                <div className="design-proj" key={project.name.es}>
                  <p className="dp-tag">{pick(project.tag, lang)}</p>
                  <p className="dp-name">{pick(project.name, lang)}</p>
                  <p className="dp-desc">{pick(project.desc, lang)}</p>
                  <div className="dp-tools">{project.chips.map((chip) => <Chip key={chip.label} chip={chip} />)}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="formacion">
          <div className="wrap">
            <SectionHead>{text.sections.training}</SectionHead>
            {trainingBlocks}
          </div>
        </section>

        <section className="section section-last" id="contacto">
          <div className="wrap">
            <SectionHead>{text.sections.contact}</SectionHead>
            <div className="contact-card">
              <div className="contact-intro">
                <h3 className="sec-title">{text.contact.title}</h3>
                <p>{text.contact.intro}</p>
              </div>
              <ContactForm lang={lang} text={text.contact} />
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <div className="footer-inner">
            <div className="f-left"><div className="f-rule" /><span className="f-name">{profile.name}</span></div>
            <span className="f-info">
              {pick(profile.footerInfo, lang)}<br />{pick(profile.footerPlace, lang)}
              {typeof visits === 'number' && <><br /><span className="visit-count" data-testid="visits">{text.footerVisits(visits)}</span></>}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
