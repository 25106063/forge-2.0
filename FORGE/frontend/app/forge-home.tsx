"use client";

import {
  ArrowDown,
  ArrowDownRight,
  ArrowUpRight,
  Asterisk,
  Check,
  ChevronDown,
  Code2,
  Command,
  Layers3,
  Menu,
  MousePointer2,
  Palette,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FormEvent, useState } from "react";

const services = [
  {
    icon: Code2,
    number: "01",
    title: "Frontend engineering",
    description:
      "Fast, resilient interfaces that make complex products feel effortless.",
    tags: ["React", "Next.js", "TypeScript"],
  },
  {
    icon: Palette,
    number: "02",
    title: "Product & UI/UX design",
    description:
      "Useful, unmistakable experiences shaped around the people using them.",
    tags: ["Research", "Prototyping", "Design systems"],
  },
  {
    icon: Layers3,
    number: "03",
    title: "Web applications",
    description:
      "Scalable digital products, engineered for real-world complexity.",
    tags: ["SaaS", "Dashboards", "Integrations"],
  },
  {
    icon: Sparkles,
    number: "04",
    title: "Launch-ready websites",
    description:
      "Distinctive landing pages and brand sites built to turn attention into action.",
    tags: ["Marketing sites", "E-commerce", "CMS"],
  },
  {
    icon: Zap,
    number: "05",
    title: "Performance & accessibility",
    description:
      "Less waiting, fewer barriers, and a better experience for everyone.",
    tags: ["Core Web Vitals", "WCAG", "Audits"],
  },
  {
    icon: MousePointer2,
    number: "06",
    title: "Responsive web design",
    description:
      "Thoughtful details and fluid layouts on every screen, big or small.",
    tags: ["Mobile-first", "Motion", "QA"],
  },
];

const projects = [
  {
    number: "01",
    name: "Northstar",
    category: "Product platform · Fintech",
    description:
      "A calmer way to understand money. A high-trust experience for the next generation of investors.",
    visual: "northstar",
    metric: "+38% activation",
    screen: "Portfolio overview",
  },
  {
    number: "02",
    name: "Form & Field",
    category: "Brand experience · Commerce",
    description:
      "Making considered furniture feel as thoughtful to shop as it is to live with.",
    visual: "field",
    metric: "2.4× conversion",
    screen: "Objects for living",
  },
  {
    number: "03",
    name: "Orbital",
    category: "Web application · Climate",
    description:
      "Turning complicated climate data into clear, confident decisions for teams.",
    visual: "orbital",
    metric: "−42% task time",
    screen: "Impact dashboard",
  },
];

const technologies = [
  "React",
  "Next.js",
  "TypeScript",
  "Tailwind CSS",
  "Framer Motion",
  "Node.js",
];

const processSteps = [
  {
    number: "01",
    title: "Discover",
    detail:
      "We get close to the problem, your people, and what success really looks like.",
  },
  {
    number: "02",
    title: "Design",
    detail:
      "We explore the right direction, test the details, and make the vision tangible.",
  },
  {
    number: "03",
    title: "Develop",
    detail:
      "Our designers and engineers work as one team to build it with care.",
  },
  {
    number: "04",
    title: "Launch",
    detail:
      "We refine, ship, and stay close—so launch is the beginning, not the end.",
  },
];

const testimonials = [
  {
    quote:
      "Forge brought the rare mix of creative ambition and engineering discipline we needed. The result feels unmistakably us—and works beautifully.",
    name: "Jordan Lee",
    role: "VP of Product, Northstar",
    initials: "JL",
  },
  {
    quote:
      "They made the complicated feel simple. We finally have a digital experience that lives up to the care we put into everything else.",
    name: "Amara Okafor",
    role: "Founder, Form & Field",
    initials: "AO",
  },
  {
    quote:
      "A thoughtful partner from the first workshop to launch day. The team moved quickly without ever losing sight of the details.",
    name: "Theo Martin",
    role: "CEO, Orbital",
    initials: "TM",
  },
];

const rise = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0 },
};

function formatApiError(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value.map(formatApiError).filter(Boolean).join("\n");
  }
  if (value && typeof value === "object") {
    return Object.values(value).map(formatApiError).filter(Boolean).join("\n");
  }
  return "";
}

function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <a className="brand" href="#home" aria-label="Forge — home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path
            d="M7 25V7h18v5H13v3h10v5H13v5H7Z"
            fill="currentColor"
          />
          <path d="M21 20h5v5h-5z" fill="currentColor" opacity=".55" />
        </svg>
      </span>
      <span>FORGE<span className="brand-reg">®</span></span>
      {footer && <span className="brand-studio">DIGITAL STUDIO</span>}
    </a>
  );
}

function SectionEyebrow({
  children,
  number,
}: {
  children: React.ReactNode;
  number?: string;
}) {
  return (
    <div className="eyebrow">
      <span className="eyebrow-dot" />
      {number && <span className="eyebrow-number">{number}</span>}
      <span>{children}</span>
    </div>
  );
}

function ProjectVisual({
  visual,
  screen,
}: {
  visual: string;
  screen: string;
}) {
  return (
    <div className={`project-visual project-visual-${visual}`} aria-hidden="true">
      <div className="browser-window">
        <div className="browser-bar">
          <div className="browser-dots"><i /><i /><i /></div>
          <span className="browser-address">{screen.toLowerCase().replaceAll(" ", "-")}.studio</span>
          <span className="browser-lock">⌑</span>
        </div>
        {visual === "northstar" && (
          <div className="mock-finance">
            <div className="mock-sidebar">
              <span className="mock-logo"><Asterisk size={17} /> northstar</span>
              <span className="mock-nav-active">Overview</span>
              <span>Investments</span><span>Activity</span>
              <div className="mock-sidebar-bottom">Settings</div>
            </div>
            <div className="mock-content">
              <span className="mock-kicker">MONDAY, OCTOBER 21</span>
              <div className="mock-topline"><b>Your portfolio</b><span>•••</span></div>
              <strong className="mock-balance">$248,590<span>.42</span></strong>
              <span className="mock-positive">↗ $12,840.20 (5.45%) this month</span>
              <div className="chart-area">
                <div className="chart-grid" />
                <svg viewBox="0 0 400 110" preserveAspectRatio="none">
                  <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#9380f4" stopOpacity=".3" /><stop offset="1" stopColor="#9380f4" stopOpacity="0" /></linearGradient></defs>
                  <path d="M0 86 C25 83 32 65 54 72 S88 81 110 61 S142 67 165 49 S198 62 221 42 S254 44 274 30 S301 44 320 25 S346 33 363 15 S384 21 400 7 V110 H0Z" fill="url(#chartFill)" />
                  <path d="M0 86 C25 83 32 65 54 72 S88 81 110 61 S142 67 165 49 S198 62 221 42 S254 44 274 30 S301 44 320 25 S346 33 363 15 S384 21 400 7" fill="none" stroke="#9582f6" strokeWidth="2.5" />
                </svg>
              </div>
              <div className="mock-labels"><span>May 01</span><span>Jun 01</span><span>Jul 01</span><span>Aug 01</span></div>
            </div>
          </div>
        )}
        {visual === "field" && (
          <div className="mock-field">
            <div className="field-nav"><span>form<span className="field-amp">&</span>field</span><span>Furniture　 Lighting　 Objects</span><span>Bag (0)</span></div>
            <div className="field-hero">
              <span className="field-caption">MADE FOR THE MOMENTS IN BETWEEN</span>
              <strong>Objects with<br /><em>a little more soul.</em></strong>
              <span className="field-link">Discover the collection ↗</span>
              <div className="field-chair"><div className="chair-back" /><div className="chair-seat" /><div className="chair-leg chair-leg-left" /><div className="chair-leg chair-leg-right" /></div>
              <div className="field-orb" />
            </div>
          </div>
        )}
        {visual === "orbital" && (
          <div className="mock-orbital">
            <div className="orbital-nav"><span className="orbital-logo"><span /> orbital</span><span>Overview　 Footprint　 Reports</span><span className="orbital-profile">JD</span></div>
            <div className="orbital-content">
              <div className="orbital-heading"><div><span className="mock-kicker">YOUR ORGANIZATION</span><b>Impact overview</b></div><span className="orbital-select">Last 12 months　⌄</span></div>
              <div className="orbital-cards">
                <div><span>CARBON FOOTPRINT</span><b>1,284 <i>tCO₂e</i></b><small>↓ 18.4% from last year</small></div>
                <div><span>RENEWABLE ENERGY</span><b>72 <i>%</i></b><small>↑ 12.0% from last year</small></div>
              </div>
              <div className="orbital-chart">
                <div className="orbital-chart-copy"><span>EMISSIONS OVER TIME</span><b>On track to hit your target</b></div>
                <div className="orbital-bars">{[48, 62, 39, 72, 53, 82, 61, 43, 69, 51, 35, 29].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)}</div>
              </div>
            </div>
          </div>
        )}
      </div>
      <span className="visual-glow" />
    </div>
  );
}

export default function ForgeHome() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [formNotice, setFormNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const reducedMotion = useReducedMotion();
  const motionDuration = reducedMotion ? 0 : 0.6;

  async function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (isSubmitting) return;

    setFormError("");
    setFormNotice("");

    if (!form.checkValidity()) {
      form.reportValidity();
      setFormError("Please complete each field and enter a valid email address.");
      return;
    }

    const formData = new FormData(form);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/enquiries/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          project_type: formData.get("projectType"),
          message: formData.get("message"),
        }),
      });

      let responseData: unknown = null;
      try {
        responseData = await response.json();
      } catch {
        responseData = null;
      }

      if (response.status !== 201) {
        const detail = formatApiError(responseData);
        throw new Error(detail || `The enquiry could not be submitted (${response.status}).`);
      }

      const notificationSent =
        responseData !== null &&
        typeof responseData === "object" &&
        "notification_sent" in responseData &&
        responseData.notification_sent === true;

      setFormNotice(
        notificationSent
          ? "Thanks — your enquiry has been sent."
          : "Your enquiry was saved, but the notification email could not be sent. The studio needs to check its email setup.",
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "We couldn't confirm your enquiry. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <main id="home">
      <header className="site-header">
        <div className="nav-shell">
          <Brand />
          <nav className="desktop-nav" aria-label="Main navigation">
            <a href="#services">Services</a>
            <a href="#work">Work</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </nav>
          <a className="nav-login" href="/login">Member login</a>
          <a className="nav-cta" href="#contact">
            Let&apos;s talk <ArrowUpRight size={15} strokeWidth={1.8} />
          </a>
          <button
            className="menu-toggle"
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              id="mobile-navigation"
              className="mobile-nav"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
            >
              <a href="#services" onClick={closeMenu}>Services <ArrowUpRight size={15} /></a>
              <a href="#work" onClick={closeMenu}>Work <ArrowUpRight size={15} /></a>
              <a href="#about" onClick={closeMenu}>About <ArrowUpRight size={15} /></a>
              <a href="#contact" onClick={closeMenu}>Contact <ArrowUpRight size={15} /></a>
              <a href="/login" onClick={closeMenu}>Member login <ArrowUpRight size={15} /></a>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <section className="hero-section section-wrap">
        <div className="hero-grid">
          <div className="hero-copy">
            <motion.div
              className="hero-eyebrow"
              initial="hidden"
              animate="visible"
              variants={rise}
              transition={{ duration: motionDuration, delay: 0.08 }}
            >
              <span className="availability-dot" />
              INDEPENDENT DIGITAL STUDIO <span className="hero-eyebrow-divider">/</span> DESIGN × ENGINEERING
            </motion.div>
            <motion.h1
              initial="hidden"
              animate="visible"
              variants={rise}
              transition={{ duration: motionDuration, delay: 0.16 }}
            >
              We forge
              <br />
              digital <span className="gradient-type">experiences.</span>
            </motion.h1>
            <motion.p
              className="hero-intro"
              initial="hidden"
              animate="visible"
              variants={rise}
              transition={{ duration: motionDuration, delay: 0.25 }}
            >
              We design and engineer high-performance digital experiences that
              turn ideas into exceptional products.
            </motion.p>
            <motion.div
              className="hero-actions"
              initial="hidden"
              animate="visible"
              variants={rise}
              transition={{ duration: motionDuration, delay: 0.34 }}
            >
              <a className="button button-primary" href="#contact">
                Start a project <ArrowUpRight size={16} />
              </a>
              <a className="button button-quiet" href="#work">
                Explore our work <ArrowDownRight size={16} />
              </a>
            </motion.div>
            <motion.div
              className="hero-proof"
              initial="hidden"
              animate="visible"
              variants={rise}
              transition={{ duration: motionDuration, delay: 0.43 }}
            >
              <div className="avatar-stack" aria-hidden="true">
                <span>F</span><span>R</span><span>✳</span>
              </div>
              <div><strong>Small by design.</strong><span>Senior minds, hands-on always.</span></div>
            </motion.div>
          </div>
          <motion.div
            className="hero-art"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reducedMotion ? 0 : 1, delay: 0.18 }}
            aria-label="Abstract Forge brand artwork"
          >
            <div className="hero-art-orbit hero-orbit-one" />
            <div className="hero-art-orbit hero-orbit-two" />
            <div className="hero-art-glow" />
            <div className="hero-monogram"><span>F</span><i /></div>
            <div className="floating-card floating-card-top">
              <span className="float-icon"><Command size={15} /></span>
              <span><b>Made with intent</b><small>Every detail matters.</small></span>
              <Check size={15} className="float-check" />
            </div>
            <div className="floating-card floating-card-bottom">
              <span className="float-live"><i /></span>
              <span><small>LIGHTHOUSE SCORE</small><b>100 <em>/ 100</em></b></span>
              <span className="score-bars"><i /><i /><i /><i /><i /><i /><i /><i /></span>
            </div>
            <div className="art-coordinate">40°43&apos;55.3&quot;N<br />73°59&apos;11.8&quot;W</div>
            <div className="art-sparkle art-sparkle-one"><Asterisk /></div>
            <div className="art-sparkle art-sparkle-two"><Asterisk /></div>
          </motion.div>
        </div>
        <div className="hero-bottom">
          <span>DESIGN FOR WHAT&apos;S NEXT.</span>
          <a href="#services">SCROLL TO EXPLORE <ArrowDown size={13} /></a>
          <span>01 — 06</span>
        </div>
      </section>

      <section className="trusted-strip" aria-label="Studio values">
        <div className="trusted-inner">
          <span>IN GOOD COMPANY</span>
          <div className="trusted-wordmarks">
            <b className="wordmark-north">northstar<span>✳</span></b>
            <b className="wordmark-form">form<span>&</span>field</b>
            <b className="wordmark-orbital"><i /> orbital</b>
            <b className="wordmark-sonar">SONAR<span>®</span></b>
            <b className="wordmark-morrow">morrow<span>+</span></b>
          </div>
        </div>
      </section>

      <section className="services-section section-pad" id="services">
        <div className="section-wrap">
          <div className="section-heading services-heading">
            <div>
              <SectionEyebrow number="01">WHAT WE DO</SectionEyebrow>
              <h2>Small team.<br /><span className="muted-heading">Unreasonable range.</span></h2>
            </div>
            <p className="section-aside">One close-knit crew from first sketch to final pixel. No handoffs. No theatre. Just good people doing thoughtful work.</p>
          </div>
          <div className="services-grid">
            {services.map(({ icon: Icon, number, title, description, tags }) => (
              <motion.article
                className="service-card"
                key={number}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                variants={rise}
                transition={{ duration: motionDuration, delay: Number(number) % 3 * 0.07 }}
              >
                <div className="service-card-top"><span className="service-number">{number}</span><Icon size={20} strokeWidth={1.55} /></div>
                <h3>{title}</h3>
                <p>{description}</p>
                <div className="service-tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="work-section section-pad" id="work">
        <div className="section-wrap">
          <div className="section-heading work-heading">
            <div>
              <SectionEyebrow number="02">SELECTED WORK</SectionEyebrow>
              <h2>Built to <span className="gradient-type">make a mark.</span></h2>
            </div>
            <a className="text-link" href="#contact">Have a project in mind? <ArrowUpRight size={15} /></a>
          </div>
          <div className="projects-list">
            {projects.map((project, index) => (
              <motion.article
                className={`project-card project-card-${project.visual}`}
                key={project.name}
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: motionDuration, delay: index * 0.08 }}
              >
                <a className="project-preview-link" href="#contact" aria-label={`Discuss a project like ${project.name}`}>
                  <ProjectVisual visual={project.visual} screen={project.screen} />
                </a>
                <div className="project-info">
                  <div className="project-meta"><span>{project.category}</span><span className="project-metric">{project.metric}</span></div>
                  <div className="project-title-line"><h3>{project.name}<span className="project-index"> / {project.number}</span></h3><a href="#contact" aria-label={`Discuss a project like ${project.name}`}><ArrowUpRight size={19} /></a></div>
                  <p>{project.description}</p>
                </div>
              </motion.article>
            ))}
          </div>
          <p className="sample-work-note"><span>✳</span> Project names and outcomes shown are illustrative sample content.</p>
        </div>
      </section>

      <section className="about-section section-pad" id="about">
        <div className="section-wrap about-grid">
          <div className="about-copy">
            <SectionEyebrow number="03">A LITTLE ABOUT US</SectionEyebrow>
            <h2>Good work isn&apos;t<br />an accident.</h2>
            <p className="about-lead">It comes from asking better questions, sweating the small stuff, and making the hard things feel simple.</p>
            <p className="about-body">Forge is an independent digital studio partnering with people building what&apos;s next. We bring design and engineering together from day one—because the best experiences don&apos;t happen at the handoff. They happen when everyone&apos;s in the room.</p>
            <a className="text-link about-link" href="#contact">A bit more about working together <ArrowUpRight size={15} /></a>
          </div>
          <div className="about-art">
            <div className="about-art-grid" />
            <div className="about-rings"><i /><i /><i /><span>F</span></div>
            <div className="about-note about-note-top"><Asterisk size={14} /> Thoughtful by nature</div>
            <div className="about-note about-note-bottom"><span>✦</span> Engineered to perform</div>
            <span className="about-coordinate">STUDIO PRINCIPLE NO. 01</span>
          </div>
        </div>
        <div className="section-wrap values-row">
          <div><span>01</span><b>Creativity with purpose</b></div>
          <div><span>02</span><b>Performance by default</b></div>
          <div><span>03</span><b>Accessible to everyone</b></div>
          <div><span>04</span><b>Code built to last</b></div>
        </div>
      </section>

      <section className="stack-section">
        <div className="section-wrap stack-row">
          <div className="stack-intro"><SectionEyebrow>THE RIGHT TOOLS</SectionEyebrow><h2>Modern stack.<br /><span className="muted-heading">No tech for tech&apos;s sake.</span></h2></div>
          <div className="stack-grid">{technologies.map((technology, index) => <div className="stack-chip" key={technology}><span className={`stack-icon stack-icon-${index}`}>{[<Command key="react" />, <Asterisk key="next" />, <span key="ts">TS</span>, <span key="tw">≈</span>, <Sparkles key="motion" />, <Code2 key="node" />][index]}</span>{technology}</div>)}</div>
        </div>
      </section>

      <section className="process-section section-pad">
        <div className="section-wrap">
          <div className="section-heading process-heading">
            <div><SectionEyebrow number="04">HOW WE WORK</SectionEyebrow><h2>From big idea<br /><span className="muted-heading">to shipped.</span></h2></div>
            <p className="section-aside">Clear thinking, close collaboration, and just enough process to keep the good work moving.</p>
          </div>
          <div className="process-grid">
            {processSteps.map((step, index) => (
              <motion.article
                className="process-step"
                key={step.number}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                variants={rise}
                transition={{ duration: motionDuration, delay: index * 0.1 }}
              >
                <div className="process-top"><span>{step.number}</span>{index < 3 && <i />}</div>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="testimonials-section section-pad">
        <div className="section-wrap">
          <div className="section-heading testimonial-heading">
            <div><SectionEyebrow number="05">KIND WORDS</SectionEyebrow><h2>Good people.<br /><span className="muted-heading">Good things said.</span></h2></div>
            <div className="quote-mark" aria-hidden="true">“</div>
          </div>
          <div className="testimonials-grid">
            {testimonials.map((testimonial, index) => (
              <motion.figure
                className="testimonial-card"
                key={testimonial.name}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                variants={rise}
                transition={{ duration: motionDuration, delay: index * 0.08 }}
              >
                <div className="testimonial-stars" aria-label="5 out of 5 stars">★★★★★</div>
                <blockquote>“{testimonial.quote}”</blockquote>
                <figcaption><span className="testimonial-avatar">{testimonial.initials}</span><span><b>{testimonial.name}</b><small>{testimonial.role}</small></span></figcaption>
              </motion.figure>
            ))}
          </div>
          <p className="sample-testimonial-note">Testimonials above are illustrative sample content.</p>
        </div>
      </section>

      <section className="contact-section section-pad" id="contact">
        <div className="section-wrap contact-grid">
          <div className="contact-copy">
            <SectionEyebrow number="06">YOUR MOVE</SectionEyebrow>
            <h2>Let&apos;s build<br />something <span className="gradient-type">extraordinary.</span></h2>
            <p>Have a good one in mind? We&apos;d love to hear what you&apos;re working on.</p>
            <div className="contact-detail"><span className="contact-detail-icon"><ArrowDownRight size={17} /></span><span><small>GOOD PROJECTS START HERE</small><b>Tell us what you&apos;re dreaming up.</b></span></div>
          </div>
          <form className="contact-form" onSubmit={handleContactSubmit} noValidate>
            <div className="form-row">
              <label>Name<input name="name" type="text" autoComplete="name" placeholder="Your name" required /></label>
              <label>Email<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label>
            </div>
            <label>What are you looking to build?
              <span className="select-wrap"><select name="projectType" defaultValue="" required>
                <option value="" disabled>Select a project type</option>
                <option value="product">A digital product</option>
                <option value="website">A website or landing page</option>
                <option value="design">Product design or UX</option>
                <option value="performance">A performance overhaul</option>
                <option value="other">Something else</option>
              </select><ChevronDown size={15} /></span>
            </label>
            <label>Tell us a little about it<textarea name="message" rows={4} minLength={20} placeholder="The big idea, the tricky bit, the thing you're excited about…" required /></label>
            <div className="form-submit-row">
              <button type="submit" className="button button-primary" disabled={isSubmitting}>
                {isSubmitting ? "Sending…" : "Send an enquiry"} <ArrowUpRight size={16} />
              </button>
              <span>Usually back within two working days.</span>
            </div>
            {formError && <p className="form-feedback form-feedback-error" role="alert">{formError}</p>}
            {formNotice && <p className="form-feedback" role="status">{formNotice}</p>}
          </form>
        </div>
      </section>

      <footer className="site-footer">
        <div className="section-wrap footer-main">
          <div className="footer-brand-block"><Brand footer /><p>Digital experiences,<br />engineered to move you.</p></div>
          <div className="footer-links">
            <div><span>EXPLORE</span><a href="#services">Services</a><a href="#work">Selected work</a><a href="#about">About Forge</a></div>
            <div><span>GET IN TOUCH</span><a href="#contact">Start a project <ArrowUpRight size={13} /></a><a href="/login">Member login <ArrowUpRight size={13} /></a><a href="#home">Back to top <ArrowUpRight size={13} /></a></div>
          </div>
        </div>
        <div className="section-wrap footer-bottom"><span>© {new Date().getFullYear()} FORGE DIGITAL STUDIO</span><span>INDEPENDENT BY NATURE. INTENTIONAL BY DESIGN.</span><a href="#home">MADE WITH INTENT <Asterisk size={13} /></a></div>
      </footer>
    </main>
  );
}
