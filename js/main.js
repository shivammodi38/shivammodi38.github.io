(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasScrollTrigger = typeof window.ScrollTrigger !== 'undefined';

  if (hasGSAP && hasScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  let lenis = null;
  const scrollProgressFill = document.getElementById('scroll-progress-fill');

  function updateScrollProgress() {
    if (!scrollProgressFill) return;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
    scrollProgressFill.style.transform = `scaleX(${progress})`;
  }

  if (!prefersReducedMotion && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4
    });

    if (hasGSAP && hasScrollTrigger) {
      lenis.on('scroll', window.ScrollTrigger.update);
      window.gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    }
  }

  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  updateScrollProgress();

  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenuIcon = document.getElementById('mobile-menu-icon');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');

  function closeMobileDrawer() {
    if (!mobileDrawer || !mobileMenuBtn) return;
    mobileDrawer.classList.remove('is-open');
    mobileMenuBtn.setAttribute('aria-expanded', 'false');
    if (mobileMenuIcon) mobileMenuIcon.textContent = 'menu';
  }

  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      const isOpen = mobileDrawer.classList.toggle('is-open');
      mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
      if (mobileMenuIcon) mobileMenuIcon.textContent = isOpen ? 'close' : 'menu';
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileDrawer.classList.contains('is-open')) {
        closeMobileDrawer();
        mobileMenuBtn.focus();
      }
    });
  }

  const navLinks = document.querySelectorAll('a[href^="#"]');
  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      e.preventDefault();
      closeMobileDrawer();

      if (lenis) {
        lenis.scrollTo(targetEl, { offset: -76 });
      } else {
        targetEl.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    });
  });

  const sectionIds = ['overview', 'skills', 'projects', 'github', 'achievements', 'contact'];
  const desktopNavLinks = document.querySelectorAll('.nav-link');

  function setActiveNav(id) {
    desktopNavLinks.forEach((a) => {
      a.classList.toggle('is-active', a.getAttribute('data-nav-section') === id);
    });
  }

  const BG_SECTION_THEMES = {
    overview: { teal: 'rgba(255, 51, 71, 0.09)', amber: 'rgba(255, 102, 117, 0.04)' },
    skills: { teal: 'rgba(220, 38, 38, 0.11)', amber: 'rgba(255, 51, 71, 0.05)' },
    projects: { teal: 'rgba(255, 51, 71, 0.08)', amber: 'rgba(255, 102, 117, 0.07)' },
    github: { teal: 'rgba(255, 51, 71, 0.11)', amber: 'rgba(153, 15, 36, 0.05)' },
    achievements: { teal: 'rgba(220, 38, 38, 0.07)', amber: 'rgba(255, 102, 117, 0.09)' },
    contact: { teal: 'rgba(255, 51, 71, 0.10)', amber: 'rgba(255, 102, 117, 0.06)' }
  };

  function applyBackgroundTheme(id) {
    const theme = BG_SECTION_THEMES[id];
    if (!theme) return;
    document.documentElement.style.setProperty('--bg-wash-teal', theme.teal);
    document.documentElement.style.setProperty('--bg-wash-amber', theme.amber);
  }

  if ('IntersectionObserver' in window) {
    const sectionObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.id);
            applyBackgroundTheme(entry.target.id);
          }
        });
      },
      { rootMargin: '-28% 0px -55% 0px', threshold: 0.01 }
    );
    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) sectionObs.observe(el);
    });
  }

  function initBootSequence(onComplete) {
    const overlay = document.getElementById('boot-overlay');
    const skipBtn = document.getElementById('boot-skip-btn');
    const progressBar = document.getElementById('boot-progress-bar');
    const percentEl = document.getElementById('boot-percent');
    const statusText = document.getElementById('boot-status-text');

    if (!overlay || prefersReducedMotion || !hasGSAP) {
      if (overlay) overlay.classList.add('is-hidden');
      onComplete();
      return;
    }

    let finished = false;
    const gsap = window.gsap;
    const progressObj = { val: 0 };

    const finishBoot = () => {
      if (finished) return;
      finished = true;
      gsap.killTweensOf(progressObj);
      gsap.to(overlay, {
        opacity: 0,
        duration: 0.25,
        ease: 'power2.out',
        onComplete: () => {
          overlay.classList.add('is-hidden');
          onComplete();
        }
      });
    };

    const bootTl = gsap.timeline({ onComplete: finishBoot });
    bootTl
      .to(progressObj, {
        val: 100,
        duration: 1.05,
        ease: 'power2.inOut',
        onUpdate: () => {
          const pct = Math.round(progressObj.val);
          if (progressBar) progressBar.style.width = `${pct}%`;
          if (percentEl) percentEl.textContent = `${pct}%`;
          if (statusText && pct > 55) statusText.textContent = 'SYSTEMS ONLINE // READY';
        }
      });

    if (skipBtn) {
      skipBtn.addEventListener('click', finishBoot, { once: true });
    }
    document.addEventListener('keydown', function onEsc(e) {
      if (e.key === 'Escape' && !finished) {
        document.removeEventListener('keydown', onEsc);
        finishBoot();
      }
    });
  }

  function initCursorSpotlight() {
    const spotlight = document.getElementById('ambient-cursor-spotlight');
    if (!spotlight || isTouchDevice || prefersReducedMotion || !hasGSAP) return;

    const gsap = window.gsap;
    const moveX = gsap.quickTo(spotlight, 'x', { duration: 0.45, ease: 'power3.out' });
    const moveY = gsap.quickTo(spotlight, 'y', { duration: 0.45, ease: 'power3.out' });
    let active = false;

    window.addEventListener('pointermove', (e) => {
      if (!active) {
        active = true;
        gsap.to(spotlight, { opacity: 1, duration: 0.4 });
      }
      moveX(e.clientX);
      moveY(e.clientY);
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      active = false;
      gsap.to(spotlight, { opacity: 0, duration: 0.4 });
    });
  }

  function initMagneticButtons() {
    if (isTouchDevice || prefersReducedMotion || !hasGSAP) return;
    const gsap = window.gsap;
    const buttons = document.querySelectorAll('[data-magnetic]');

    buttons.forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.22;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.24;
        gsap.to(btn, {
          x: dx,
          y: dy,
          duration: 0.22,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      });

      btn.addEventListener('pointerleave', () => {
        gsap.to(btn, {
          x: 0,
          y: 0,
          duration: 0.38,
          ease: 'back.out(1.4)'
        });
      });
    });
  }

  function initTextDecoding() {
    if (prefersReducedMotion || !hasGSAP || !hasScrollTrigger) return;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/$';
    const headings = document.querySelectorAll('[data-decode-text]');

    headings.forEach((el) => {
      const targetText = el.textContent.trim();
      const obj = { progress: 0 };

      window.ScrollTrigger.create({
        trigger: el,
        start: 'top 90%',
        once: true,
        onEnter: () => {
          window.gsap.to(obj, {
            progress: 1,
            duration: 0.65,
            ease: 'power2.out',
            onUpdate: () => {
              const lockCount = Math.floor(obj.progress * targetText.length);
              let out = '';
              for (let i = 0; i < targetText.length; i++) {
                const ch = targetText[i];
                if (ch === ' ' || i < lockCount) {
                  out += ch;
                } else {
                  out += chars[Math.floor(Math.random() * chars.length)];
                }
              }
              el.textContent = out;
            },
            onComplete: () => {
              el.textContent = targetText;
            }
          });
        }
      });
    });
  }

  function initHeroAnimations() {
    if (prefersReducedMotion || !hasGSAP) return;

    const gsap = window.gsap;
    const heroTitle = document.getElementById('hero-title');
    const heroSubtitle = document.getElementById('hero-subtitle');
    const staggerItems = document.querySelectorAll('.hero-stagger');
    const scanLine = document.getElementById('hero-scan-line');

    const charTargets = [];
    if (heroTitle) {
      heroTitle.querySelectorAll('.hero-mask-inner').forEach((wordEl) => {
        const text = wordEl.textContent.trim();
        wordEl.innerHTML = text
          .split('')
          .map((ch) => `<span class="text-char-mask"><span class="text-char-inner">${ch === ' ' ? '&nbsp;' : ch}</span></span>`)
          .join('');
        wordEl.querySelectorAll('.text-char-inner').forEach((el) => charTargets.push(el));
      });
    }

    const wordTargets = [];
    if (heroSubtitle) {
      const subText = heroSubtitle.textContent.trim();
      heroSubtitle.innerHTML = subText
        .split(/\s+/)
        .map((w) => `<span class="text-word-inner">${w}</span>`)
        .join(' ');
      heroSubtitle.querySelectorAll('.text-word-inner').forEach((el) => wordTargets.push(el));
    }

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    if (charTargets.length > 0) {
      tl.from(charTargets, {
        yPercent: 112,
        opacity: 0,
        duration: 0.55,
        stagger: 0.032,
        clearProps: 'transform,opacity'
      });
    }

    if (wordTargets.length > 0) {
      tl.from(
        wordTargets,
        {
          y: 10,
          opacity: 0,
          duration: 0.42,
          stagger: 0.045,
          ease: 'power2.out',
          clearProps: 'transform,opacity'
        },
        '-=0.35'
      );
    }

    tl.from(
      staggerItems,
      {
        y: 12,
        opacity: 0,
        duration: 0.48,
        stagger: 0.07,
        clearProps: 'transform,opacity'
      },
      '-=0.32'
    );

    if (scanLine) {
      gsap.set(scanLine, { y: 0, opacity: 0 });
      gsap
        .timeline({ repeat: -1, repeatDelay: 3.8 })
        .to(scanLine, { opacity: 0.8, duration: 0.4, ease: 'power1.in' })
        .to(scanLine, { y: 340, duration: 2.8, ease: 'none' }, '<')
        .to(scanLine, { opacity: 0, duration: 0.5, ease: 'power1.out' }, '-=0.5');
    }

    const outerRing = document.getElementById('hud-outer-ring');
    const innerRing = document.getElementById('hud-inner-ring');
    const beamSweep = document.getElementById('hud-beam-sweep');

    if (outerRing) {
      gsap.to(outerRing, {
        rotation: 360,
        duration: 30,
        repeat: -1,
        ease: 'none',
        transformOrigin: '50% 50%'
      });
    }
    if (innerRing) {
      gsap.to(innerRing, {
        rotation: -360,
        duration: 22,
        repeat: -1,
        ease: 'none',
        transformOrigin: '50% 50%'
      });
    }
    if (beamSweep) {
      gsap.to(beamSweep, {
        rotation: 360,
        duration: 8.5,
        repeat: -1,
        ease: 'none',
        transformOrigin: '50% 50%'
      });
    }

    if (!isTouchDevice) {
      const heroSection = document.getElementById('overview');
      const hudWrap = document.getElementById('hud-3d-wrap');
      const parallaxEls = document.querySelectorAll('[data-parallax]');

      if (heroSection) {
        heroSection.addEventListener(
          'pointermove',
          (e) => {
            const rect = heroSection.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width - 0.5;
            const ny = (e.clientY - rect.top) / rect.height - 0.5;

            parallaxEls.forEach((el) => {
              const depth = parseFloat(el.getAttribute('data-parallax') || '0');
              gsap.to(el, {
                x: nx * depth * 36,
                y: ny * depth * 26,
                duration: 0.55,
                ease: 'power2.out',
                overwrite: 'auto'
              });
            });

            if (hudWrap) {
              gsap.to(hudWrap, {
                rotateY: nx * 10,
                rotateX: -ny * 10,
                duration: 0.55,
                ease: 'power2.out',
                overwrite: 'auto'
              });
            }
          },
          { passive: true }
        );

        heroSection.addEventListener('pointerleave', () => {
          parallaxEls.forEach((el) => {
            gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'power2.out' });
          });
          if (hudWrap) {
            gsap.to(hudWrap, { rotateX: 0, rotateY: 0, duration: 0.7, ease: 'power2.out' });
          }
        });
      }
    }
  }

  function initScrollReveals() {
    if (prefersReducedMotion || !hasGSAP || !hasScrollTrigger) {
      document.querySelectorAll('.skill-bar').forEach((bar) => {
        bar.style.width = `${bar.getAttribute('data-target') || 50}%`;
      });
      document.querySelectorAll('.skill-pct-counter').forEach((c) => {
        c.textContent = `${c.getAttribute('data-target') || 50}%`;
      });
      return;
    }

    const gsap = window.gsap;

    document.querySelectorAll('.section-group').forEach((section) => {
      const header = section.querySelector('.section-header-reveal');
      const cards = section.querySelectorAll('.reveal-card');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 84%',
          once: true
        }
      });

      if (header) {
        tl.from(header, {
          y: 18,
          opacity: 0,
          duration: 0.5,
          ease: 'power2.out',
          clearProps: 'transform,opacity'
        });
      }

      if (cards.length > 0) {
        tl.from(
          cards,
          {
            y: 22,
            opacity: 0,
            duration: 0.5,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'transform,opacity'
          },
          header ? '-=0.25' : 0
        );
      }
    });

    document.querySelectorAll('.project-card').forEach((card) => {
      const wrap = card.querySelector('.project-thumb-wrap');
      const img = card.querySelector('.project-thumb');
      const title = card.querySelector('.project-title');
      const badges = card.querySelectorAll('.project-tech-badge');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: card,
          start: 'top 86%',
          once: true
        }
      });

      if (wrap) {
        tl.fromTo(
          wrap,
          { clipPath: 'inset(100% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.72, ease: 'power3.out', clearProps: 'clipPath' }
        );
      }

      if (img) {
        tl.from(
          img,
          { scale: 1.07, duration: 0.8, ease: 'power2.out', clearProps: 'transform' },
          '<'
        );

        gsap.fromTo(
          img,
          { yPercent: -5 },
          {
            yPercent: 5,
            ease: 'none',
            scrollTrigger: {
              trigger: wrap || card,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true
            }
          }
        );
      }

      if (title) {
        const rawTitle = title.textContent.trim();
        title.innerHTML = `<span class="text-mask-wrap"><span class="text-mask-inner">${rawTitle}</span></span>`;
        const maskInner = title.querySelector('.text-mask-inner');
        tl.from(
          maskInner,
          { yPercent: 108, opacity: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity' },
          '-=0.42'
        );
      }

      const desc = card.querySelector('p');
      if (desc) {
        tl.from(
          desc,
          { y: 8, opacity: 0, duration: 0.42, ease: 'power2.out', clearProps: 'transform,opacity' },
          '-=0.28'
        );
      }

      if (badges.length > 0) {
        tl.from(
          badges,
          { y: 8, opacity: 0, duration: 0.32, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' },
          '-=0.22'
        );
      }
    });

    document.querySelectorAll('.skill-bar').forEach((bar) => {
      const target = parseInt(bar.getAttribute('data-target') || '50', 10);
      const counter = document.querySelector(`.skill-pct-counter[data-bar-id="${bar.id}"]`);
      const obj = { val: 0 };

      gsap.to(bar, {
        width: `${target}%`,
        duration: 0.95,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: bar,
          start: 'top 92%',
          once: true,
          onEnter: () => {
            bar.classList.add('is-surging');
            setTimeout(() => bar.classList.remove('is-surging'), 800);
          }
        }
      });

      if (counter) {
        gsap.to(obj, {
          val: target,
          duration: 0.95,
          ease: 'power3.out',
          onUpdate: () => {
            counter.textContent = `${Math.round(obj.val)}%`;
          },
          scrollTrigger: {
            trigger: bar,
            start: 'top 92%',
            once: true
          }
        });
      }
    });
  }

  const SKILL_NODE_INFO = {
    core: {
      title: 'CSE Core Foundations',
      tier: 'TIER 01 // ACTIVE',
      desc: 'First-year engineering logic, problem decomposition, and algorithmic thinking in C++ and Python.',
      connectors: ['conn-core-web', 'conn-core-py']
    },
    web: {
      title: 'Web Technologies (HTML / CSS / JS)',
      tier: 'TIER 02 // BUILDING',
      desc: 'Semantic HTML5, responsive CSS Grid/Flexbox design systems, and interactive vanilla JavaScript.',
      connectors: ['conn-core-web', 'conn-web-ui', 'conn-web-git']
    },
    'python-cpp': {
      title: 'Python & C++ Core',
      tier: 'TIER 02 // BUILDING',
      desc: 'Data structures, problem solving in C++, and Python scripting for AI/ML exploration.',
      connectors: ['conn-core-py', 'conn-py-aiml']
    },
    ui: {
      title: 'UI Systems & Motion',
      tier: 'TIER 03 // PRACTICAL',
      desc: 'Accessible dark-mode interfaces, micro-interactions, and GSAP motion choreography.',
      connectors: ['conn-core-web', 'conn-web-ui']
    },
    git: {
      title: 'Git & Open-Source Workflow',
      tier: 'TIER 03 // GSoC PREP',
      desc: 'Clean branching, pull requests, issue triage, and static deployment via GitHub Pages.',
      connectors: ['conn-core-web', 'conn-web-git']
    },
    aiml: {
      title: 'AI & ML Trajectory',
      tier: 'TIER 03 // EXPLORING',
      desc: 'Foundational Python workflows, prompt engineering, and applied machine learning coursework.',
      connectors: ['conn-core-py', 'conn-py-aiml']
    }
  };

  function initSkillTree() {
    const svg = document.getElementById('skill-tree-svg');
    const nodes = document.querySelectorAll('.skill-tree-node');
    const connectors = document.querySelectorAll('.skill-tree-connector');
    const detailTitle = document.getElementById('node-detail-title');
    const detailTier = document.getElementById('node-detail-tier');
    const detailDesc = document.getElementById('node-detail-desc');
    const skillCards = document.querySelectorAll('.skill-card');

    function activateNode(nodeKey) {
      const info = SKILL_NODE_INFO[nodeKey];
      if (!info) return;

      nodes.forEach((n) => {
        const isMatch = n.getAttribute('data-skill-node') === nodeKey;
        n.classList.toggle('is-active', isMatch);
        n.setAttribute('aria-pressed', String(isMatch));
      });

      connectors.forEach((c) => {
        c.classList.toggle('is-lit', info.connectors.includes(c.id));
      });

      if (detailTitle) detailTitle.textContent = info.title;
      if (detailTier) detailTier.textContent = info.tier;
      if (detailDesc) detailDesc.textContent = info.desc;

      skillCards.forEach((card) => {
        const groups = (card.getAttribute('data-skill-group') || '').split(' ');
        card.classList.toggle('is-highlighted', groups.includes(nodeKey));
      });
    }

    nodes.forEach((node) => {
      const key = node.getAttribute('data-skill-node');
      node.addEventListener('click', () => activateNode(key));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activateNode(key);
        }
      });
    });

    if (prefersReducedMotion || !hasGSAP || !hasScrollTrigger || !svg) {
      connectors.forEach((c) => {
        c.style.strokeDashoffset = '0';
      });
      return;
    }

    const gsap = window.gsap;
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: svg,
        start: 'top 84%',
        once: true
      }
    });

    tl.to(connectors, {
      strokeDashoffset: 0,
      duration: 0.75,
      stagger: 0.14,
      ease: 'power2.out'
    }).from(
      nodes,
      {
        opacity: 0,
        scale: 0.92,
        transformOrigin: 'center center',
        duration: 0.4,
        stagger: 0.1,
        ease: 'power2.out'
      },
      '-=0.45'
    );
  }

  function initEditableSkills() {
    const selects = document.querySelectorAll('.skill-level-select');
    const toggleBtn = document.getElementById('toggle-skill-edit');
    const toggleLabel = document.getElementById('toggle-skill-edit-label');
    const skillsGrid = document.getElementById('skills-grid');

    selects.forEach((sel) => {
      const key = sel.getAttribute('data-skill-key');
      const barId = sel.getAttribute('data-bar-id');
      const bar = document.getElementById(barId);
      const saved = key ? localStorage.getItem(`dev_ascension_skill_${key}`) : null;

      const counter = barId ? document.querySelector(`.skill-pct-counter[data-bar-id="${barId}"]`) : null;
      const card = sel.closest('.skill-card');

      if (saved && Array.from(sel.options).some((o) => o.value === saved)) {
        sel.value = saved;
        if (bar) bar.setAttribute('data-target', saved);
        if (counter) counter.setAttribute('data-target', saved);
      }

      sel.addEventListener('change', () => {
        const val = parseInt(sel.value, 10);
        if (key) localStorage.setItem(`dev_ascension_skill_${key}`, String(val));
        if (bar) {
          bar.setAttribute('data-target', String(val));
          if (hasGSAP && !prefersReducedMotion) {
            bar.classList.add('is-surging');
            if (card) card.classList.add('is-level-surge');
            window.gsap.to(bar, {
              width: `${val}%`,
              duration: 0.55,
              ease: 'power3.out',
              onComplete: () => {
                bar.classList.remove('is-surging');
                if (card) card.classList.remove('is-level-surge');
              }
            });
          } else {
            bar.style.width = `${val}%`;
          }
        }
        if (counter) {
          counter.setAttribute('data-target', String(val));
          const startVal = parseInt(counter.textContent, 10) || 0;
          if (hasGSAP && !prefersReducedMotion) {
            const obj = { v: startVal };
            window.gsap.to(obj, {
              v: val,
              duration: 0.55,
              ease: 'power3.out',
              onUpdate: () => {
                counter.textContent = `${Math.round(obj.v)}%`;
              }
            });
          } else {
            counter.textContent = `${val}%`;
          }
        }
      });
    });

    if (toggleBtn && skillsGrid) {
      toggleBtn.addEventListener('click', () => {
        const isEditing = skillsGrid.classList.toggle('skill-edit-active');
        toggleBtn.setAttribute('aria-pressed', String(isEditing));
        if (toggleLabel) toggleLabel.textContent = isEditing ? 'Editing Active' : 'Edit Levels';
        if (isEditing && selects[0]) {
          selects[0].focus();
        }
      });
    }
  }

  function initProjectCards() {
    const cards = document.querySelectorAll('[data-tilt-card]');

    if (!isTouchDevice && !prefersReducedMotion) {
      cards.forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const nx = x / rect.width - 0.5;
          const ny = y / rect.height - 0.5;

          card.style.setProperty('--spot-x', `${x}px`);
          card.style.setProperty('--spot-y', `${y}px`);

          const inSticker = e.target.closest('.project-thumb-wrap.sticker-mounted');
          const isPeeling = card.querySelector('.project-thumb-wrap.is-peeling');

          if (hasGSAP) {
            if (inSticker || isPeeling) {
              window.gsap.to(card, {
                rotateX: 0,
                rotateY: 0,
                duration: 0.25,
                ease: 'power2.out',
                overwrite: 'auto'
              });
              return;
            }
            const rotY = Math.max(-4, Math.min(4, nx * 8));
            const rotX = Math.max(-4, Math.min(4, -ny * 8));
            window.gsap.to(card, {
              rotateY: rotY,
              rotateX: rotX,
              transformPerspective: 950,
              duration: 0.35,
              ease: 'power2.out',
              overwrite: 'auto'
            });
          }
        });

        card.addEventListener('pointerleave', () => {
          if (hasGSAP) {
            window.gsap.to(card, {
              rotateX: 0,
              rotateY: 0,
              duration: 0.65,
              ease: 'power3.out'
            });
          }
        });
      });
    }

    const detailButtons = document.querySelectorAll('.project-details-toggle');
    detailButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const panelId = btn.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;
        if (!panel) return;

        const isOpen = panel.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(isOpen));
        const icon = btn.querySelector('.material-symbols-outlined');
        if (icon) {
          icon.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
        }
      });
    });

    const modal = document.getElementById('project-modal');
    const backdrop = document.getElementById('pm-backdrop');
    const dialog = document.getElementById('pm-dialog');
    const closeBtn = document.getElementById('pm-close');
    const pmImg = document.getElementById('pm-image');
    const pmQuest = document.getElementById('pm-quest');
    const pmTitle = document.getElementById('pm-title');
    const pmDesc = document.getElementById('pm-desc');
    const pmHighlights = document.getElementById('pm-highlights');
    const pmStack = document.getElementById('pm-stack');
    const pmGithub = document.getElementById('pm-github');
    const pmDemo = document.getElementById('pm-demo');

    const PROJECT_DATA = {
      caresphere: {
        quest: 'QUEST 01',
        title: 'CareSphere',
        image: 'images/caresphere.png',
        alt: 'CareSphere healthcare triage dashboard preview',
        desc: 'Patient-centric healthcare companion and triage dashboard focused on accessible symptom intake and clear appointment tracking.',
        highlights: [
          'Structured symptom intake flow with instant triage priority indicators',
          'Responsive appointment tracking cards designed for clarity under stress',
          'Modular vanilla JavaScript state updates with accessible form validation'
        ],
        stack: ['HTML', 'CSS', 'JavaScript'],
        github: 'https://github.com/shivammodi38/CareSphere',
        demo: 'https://shivammodi38.github.io/CareSphere/'
      },
      fasalbudget: {
        quest: 'QUEST 02',
        title: 'FasalBudget',
        image: 'images/fasalbudget.png',
        alt: 'FasalBudget agricultural planning preview',
        desc: 'Agricultural production planning and farm expense budgeting tool helping Bihar farmers track input costs and projected seasonal margins.',
        highlights: [
          'Categorizes seed, fertilizer, irrigation, and labor costs per crop cycle',
          'Projects expected yield revenue and net profit margins cleanly',
          'Built for low-friction mobile and desktop usability in rural workflows'
        ],
        stack: ['Python', 'JavaScript', 'HTML/CSS'],
        github: 'https://github.com/shivammodi38/fasalbudget',
        demo: 'https://shivammodi38.github.io/fasalbudget/'
      },
      techquest: {
        quest: 'QUEST 03',
        title: 'TechQuest 2027',
        image: 'images/techquest.png',
        alt: 'TechQuest 2027 college festival portal preview',
        desc: 'Responsive college festival website featuring event details, technical tracks, schedules, student registration, and downloadable brochures.',
        highlights: [
          'Multi-track event discovery with clear schedule and rule breakdowns',
          'Student team registration interface with responsive mobile navigation',
          'Downloadable event brochures and clean dark-mode visual hierarchy'
        ],
        stack: ['HTML', 'CSS', 'JavaScript'],
        github: 'https://github.com/shivammodi38/collage_web_site',
        demo: ''
      }
    };

    let lastTrigger = null;

    function openProjectModal(key, triggerEl) {
      const data = PROJECT_DATA[key];
      if (!modal || !data) return;
      lastTrigger = triggerEl || null;

      if (pmImg) {
        pmImg.src = data.image;
        pmImg.alt = data.alt;
      }
      if (pmQuest) pmQuest.textContent = data.quest;
      if (pmTitle) pmTitle.textContent = data.title;
      if (pmDesc) pmDesc.textContent = data.desc;
      if (pmHighlights) {
        pmHighlights.innerHTML = data.highlights.map((item) => `<li>${item}</li>`).join('');
      }
      if (pmStack) {
        pmStack.innerHTML = data.stack
          .map((tech) => `<span class="font-mono text-mono-sm bg-surface-container-high text-on-surface-variant border border-outline rounded-full px-gutter-sm py-gutter-xs">${tech}</span>`)
          .join('');
      }
      if (pmGithub) pmGithub.href = data.github;
      if (pmDemo) {
        if (data.demo) {
          pmDemo.href = data.demo;
          pmDemo.hidden = false;
        } else {
          pmDemo.hidden = true;
        }
      }

      modal.hidden = false;
      document.body.style.overflow = 'hidden';

      if (hasGSAP && !prefersReducedMotion) {
        window.gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power2.out' });
        window.gsap.fromTo(
          dialog,
          { opacity: 0, scale: 0.94, y: 18 },
          { opacity: 1, scale: 1, y: 0, duration: 0.34, ease: 'power3.out' }
        );
      }

      if (closeBtn) closeBtn.focus();
    }

    function closeProjectModal() {
      if (!modal || modal.hidden) return;
      const finishClose = () => {
        modal.hidden = true;
        document.body.style.overflow = '';
        if (lastTrigger) lastTrigger.focus();
      };

      if (hasGSAP && !prefersReducedMotion) {
        window.gsap.to(backdrop, { opacity: 0, duration: 0.2, ease: 'power2.in' });
        window.gsap.to(dialog, {
          opacity: 0,
          scale: 0.96,
          y: 12,
          duration: 0.2,
          ease: 'power2.in',
          onComplete: finishClose
        });
      } else {
        finishClose();
      }
    }

    window.openProjectModalByKey = openProjectModal;

    document.querySelectorAll('[data-project-trigger]').forEach((trigger) => {
      const key = trigger.getAttribute('data-project-trigger');
      const handleLaunch = () => {
        if (trigger.dataset.stickerDragged === 'true') return;
        if (typeof window.launchProjectPortal === 'function') {
          window.launchProjectPortal(key, trigger);
        } else {
          openProjectModal(key, trigger);
        }
      };
      trigger.addEventListener('click', handleLaunch);
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleLaunch();
        }
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeProjectModal);
    if (backdrop) backdrop.addEventListener('click', closeProjectModal);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal && !modal.hidden) {
        closeProjectModal();
      }
    });
  }

  function spawnGoldenParticles(container) {
    if (!container || !hasGSAP) return;
    const count = 8;
    const particles = [];

    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.className = 'achievement-gold-particle';
      container.appendChild(dot);
      particles.push(dot);

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 16 + Math.random() * 20;

      window.gsap.fromTo(
        dot,
        { x: 0, y: 0, scale: 0.6, opacity: 0.95 },
        {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          scale: 0,
          opacity: 0,
          duration: 0.85,
          ease: 'power2.out',
          onComplete: () => dot.remove()
        }
      );
    }
  }

  function initAchievements() {
    const cards = document.querySelectorAll('.achievement-card');
    if (prefersReducedMotion || !hasGSAP || !hasScrollTrigger) {
      cards.forEach((c) => c.classList.add('is-unlocked'));
      return;
    }

    const gsap = window.gsap;
    cards.forEach((card, idx) => {
      const sweep = card.querySelector('.achievement-sweep');
      const burst = card.querySelector('.achievement-particle-burst');

      window.ScrollTrigger.create({
        trigger: card,
        start: 'top 86%',
        once: true,
        onEnter: () => {
          card.classList.add('is-unlocked');
          if (burst) spawnGoldenParticles(burst);
          if (sweep) {
            gsap.fromTo(
              sweep,
              { xPercent: 0 },
              {
                xPercent: 340,
                duration: 1.05,
                delay: idx * 0.15,
                ease: 'power2.inOut'
              }
            );
          }
        }
      });
    });
  }

  function initDeveloperJourney() {
    const config = window.DEV_MILESTONES_CONFIG;
    if (!config || !Array.isArray(config.milestones)) return;

    const stageBadge = document.getElementById('journey-stage-badge');
    const stageText = document.getElementById('journey-stage-text');
    const nextObjEl = document.getElementById('journey-next-objective');
    const countTextEl = document.getElementById('journey-count-text');
    const pctCounterEl = document.getElementById('journey-pct-counter');
    const segmentsWrap = document.getElementById('journey-segments');
    const roadmapList = document.getElementById('journey-roadmap-list');

    const total = config.milestones.length;
    const completedCount = config.milestones.filter((m) => m.status === 'completed').length;
    const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
    const nextMilestone = config.milestones.find((m) => m.status === 'in_progress') || config.milestones.find((m) => m.status === 'upcoming');

    if (stageText) stageText.textContent = config.stageLabel || 'STAGE 01';
    if (nextObjEl && nextMilestone) nextObjEl.textContent = nextMilestone.title;
    if (countTextEl) countTextEl.textContent = `${completedCount} / ${total} COMPLETED`;

    if (segmentsWrap) {
      segmentsWrap.innerHTML = '';
      segmentsWrap.setAttribute('aria-valuenow', String(pct));
      segmentsWrap.style.gridTemplateColumns = `repeat(${total}, minmax(0, 1fr))`;

      config.milestones.forEach((m) => {
        const seg = document.createElement('div');
        seg.className = 'journey-segment';
        if (m.status === 'completed') seg.classList.add('is-completed');
        else if (m.status === 'in_progress') seg.classList.add('is-in-progress');
        seg.title = `${m.title} — ${m.status.replace('_', ' ')}`;
        segmentsWrap.appendChild(seg);
      });
    }

    if (roadmapList) {
      roadmapList.innerHTML = '';
      config.milestones.forEach((m) => {
        const li = document.createElement('li');
        li.className = 'journey-milestone-item';
        if (m.status === 'in_progress') li.classList.add('is-in-progress');

        const statusLabel = m.status === 'completed' ? 'DONE' : m.status === 'in_progress' ? 'ACTIVE' : 'NEXT';
        const statusColor = m.status === 'completed' ? 'text-glow' : m.status === 'in_progress' ? 'text-secondary' : 'text-on-surface-variant';

        li.innerHTML = `<span class="font-body text-body-sm text-on-surface truncate">${m.title}</span><span class="font-mono text-mono-sm ${statusColor} shrink-0">${statusLabel}</span>`;
        roadmapList.appendChild(li);
      });
    }

    const prevStage = localStorage.getItem('dev_ascension_stage_completed');
    const currentStageKey = `${config.stageLabel}:${completedCount}`;
    if (prevStage && prevStage !== currentStageKey && stageBadge) {
      stageBadge.classList.add('journey-stage-unlock');
    }
    localStorage.setItem('dev_ascension_stage_completed', currentStageKey);

    if (prefersReducedMotion || !hasGSAP || !hasScrollTrigger) {
      if (pctCounterEl) pctCounterEl.textContent = String(pct);
      return;
    }

    const segments = segmentsWrap ? segmentsWrap.querySelectorAll('.journey-segment') : [];
    if (segments.length > 0) {
      window.gsap.from(segments, {
        scaleX: 0,
        opacity: 0.25,
        duration: 0.45,
        stagger: 0.09,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: segmentsWrap,
          start: 'top 90%',
          once: true
        }
      });
    }

    if (pctCounterEl) {
      const obj = { val: 0 };
      window.gsap.to(obj, {
        val: pct,
        duration: 1.05,
        ease: 'power2.out',
        onUpdate: () => {
          pctCounterEl.textContent = String(Math.round(obj.val));
        },
        scrollTrigger: {
          trigger: pctCounterEl,
          start: 'top 90%',
          once: true
        }
      });
    }
  }

  function initSurfaceHovers() {
    if (isTouchDevice || prefersReducedMotion || !hasGSAP) return;
    const gsap = window.gsap;
    const surfaces = document.querySelectorAll('.reveal-card, .skill-card, .achievement-card');

    surfaces.forEach((card) => {
      if (card.hasAttribute('data-tilt-card')) return;

      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const nx = x / rect.width - 0.5;
        const ny = y / rect.height - 0.5;

        card.style.setProperty('--spot-x', `${x}px`);
        card.style.setProperty('--spot-y', `${y}px`);
        card.style.setProperty('--spot-opacity', '1');

        const rotY = Math.max(-3.5, Math.min(3.5, nx * 7));
        const rotX = Math.max(-3.5, Math.min(3.5, -ny * 7));

        gsap.to(card, {
          rotateY: rotY,
          rotateX: rotX,
          transformPerspective: 950,
          duration: 0.26,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      });

      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--spot-opacity', '0');
        gsap.to(card, {
          rotateX: 0,
          rotateY: 0,
          duration: 0.34,
          ease: 'power2.out'
        });
      });
    });

    document.querySelectorAll('.achievement-card').forEach((card) => {
      const sweep = card.querySelector('.achievement-sweep');
      if (!sweep) return;
      card.addEventListener('pointerenter', () => {
        gsap.fromTo(
          sweep,
          { xPercent: 0 },
          { xPercent: 340, duration: 0.38, ease: 'power2.out', overwrite: 'auto' }
        );
      });
    });
  }

  function initMissionTypewriter() {
    const el = document.getElementById('mission-typewriter');
    if (!el || prefersReducedMotion || !hasGSAP || !hasScrollTrigger) return;

    const targetText = el.textContent.trim();
    el.style.minHeight = `${el.getBoundingClientRect().height || 28}px`;

    window.ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () => {
        const obj = { count: 0 };
        window.gsap.to(obj, {
          count: targetText.length,
          duration: 0.85,
          ease: 'none',
          onUpdate: () => {
            const len = Math.floor(obj.count);
            el.innerHTML = `${targetText.slice(0, len)}<span class="typewriter-cursor" aria-hidden="true"></span>`;
          },
          onComplete: () => {
            el.textContent = targetText;
            el.style.minHeight = '';
          }
        });
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initDeveloperJourney();
    initEditableSkills();
    initCursorSpotlight();
    initMagneticButtons();
    initSurfaceHovers();
    initTextDecoding();
    initMissionTypewriter();
    initScrollReveals();
    initSkillTree();
    initProjectCards();
    initAchievements();

    const heroDesc = document.getElementById('hero-description');
    if (heroDesc) {
      if (isTouchDevice) {
        heroDesc.addEventListener('click', () => {
          heroDesc.classList.toggle('is-revealed');
        });
      } else if (!prefersReducedMotion && hasGSAP) {
        const spot = { x: 0, y: 0, r: 0 };
        const updateMask = () => {
          heroDesc.style.setProperty('--desc-x', `${spot.x}px`);
          heroDesc.style.setProperty('--desc-y', `${spot.y}px`);
          heroDesc.style.setProperty('--desc-radius', `${spot.r}px`);
        };

        heroDesc.addEventListener('pointermove', (e) => {
          const rect = heroDesc.getBoundingClientRect();
          const tx = e.clientX - rect.left;
          const ty = e.clientY - rect.top;
          window.gsap.to(spot, {
            x: tx,
            y: ty,
            r: 135,
            duration: 0.25,
            ease: 'power2.out',
            overwrite: 'auto',
            onUpdate: updateMask
          });
        }, { passive: true });

        heroDesc.addEventListener('pointerleave', () => {
          window.gsap.to(spot, {
            r: 0,
            duration: 0.32,
            ease: 'power2.out',
            overwrite: 'auto',
            onUpdate: updateMask
          });
        });
      }
    }

    initBootSequence(() => {
      initHeroAnimations();
      if (typeof window.startAvatarReconstruction === 'function') {
        window.startAvatarReconstruction();
      }
    });
  });
})();
