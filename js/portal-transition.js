(function () {
  'use strict';

  const PROJECT_DESTINATIONS = {
    caresphere: {
      quest: 'QUEST 01',
      title: 'CareSphere',
      url: 'https://shivammodi38.github.io/CareSphere/',
      btnLabel: 'Open Project'
    },
    fasalbudget: {
      quest: 'QUEST 02',
      title: 'FasalBudget',
      url: 'https://shivammodi38.github.io/fasalbudget/',
      btnLabel: 'Open Project'
    },
    techquest: {
      quest: 'QUEST 03',
      title: 'TechQuest 2027',
      url: 'https://github.com/shivammodi38/collage_web_site',
      btnLabel: 'Open Repository'
    }
  };

  let isPortalActive = false;

  window.launchProjectPortal = function launchProjectPortal(key, triggerEl) {
    if (isPortalActive) return;
    const dest = PROJECT_DESTINATIONS[key];
    if (!dest) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasGSAP = typeof window.gsap !== 'undefined';

    if (prefersReducedMotion || !hasGSAP) {
      if (typeof window.openProjectModalByKey === 'function') {
        window.openProjectModalByKey(key, triggerEl);
      }
      return;
    }

    const card = triggerEl.closest('.project-card');
    const img = triggerEl.querySelector('img');
    if (!img) return;

    isPortalActive = true;
    const gsap = window.gsap;
    const rect = img.getBoundingClientRect();

    if (typeof window.triggerEnergyOrbImpact === 'function') {
      window.triggerEnergyOrbImpact(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
    }
    if (card) card.classList.add('is-portal-active');

    document.body.style.overflow = 'hidden';

    const backdrop = document.createElement('div');
    backdrop.className = 'portal-backdrop';
    document.body.appendChild(backdrop);

    const stage = document.createElement('div');
    stage.className = 'portal-clone-stage';
    document.body.appendChild(stage);

    const cloneCard = document.createElement('div');
    cloneCard.className = 'portal-clone-card';
    cloneCard.style.left = `${rect.left}px`;
    cloneCard.style.top = `${rect.top}px`;
    cloneCard.style.width = `${rect.width}px`;
    cloneCard.style.height = `${rect.height}px`;
    cloneCard.style.pointerEvents = 'auto';

    const cloneImg = document.createElement('img');
    cloneImg.src = img.currentSrc || img.src;
    cloneImg.alt = img.alt || dest.title;
    cloneCard.appendChild(cloneImg);

    const trail = document.createElement('div');
    trail.className = 'portal-energy-trail';
    cloneCard.appendChild(trail);

    const hudBar = document.createElement('div');
    hudBar.className = 'portal-hud-bar';
    hudBar.innerHTML = `
      <div class="flex items-center gap-gutter-sm min-w-0">
        <span class="font-mono text-mono-sm text-secondary shrink-0">${dest.quest}</span>
        <span class="font-headline text-title-md text-on-surface truncate">${dest.title}</span>
      </div>
      <div class="flex items-center gap-gutter-sm shrink-0">
        <a id="portal-open-link" href="${dest.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-gutter-xs bg-primary text-on-primary font-label text-label-md px-gutter-md py-gutter-xs rounded border border-primary hover:bg-glow hover:border-glow transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
          <span>${dest.btnLabel}</span>
          <span class="material-symbols-outlined text-title-sm" aria-hidden="true">open_in_new</span>
        </a>
        <button id="portal-close-btn" type="button" aria-label="Close project preview" class="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-high border border-outline text-on-surface-variant hover:text-on-surface hover:border-outline-glow transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
          <span class="material-symbols-outlined text-title-sm" aria-hidden="true">close</span>
        </button>
      </div>
    `;
    cloneCard.appendChild(hudBar);
    stage.appendChild(cloneCard);

    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const midW = isMobile ? Math.min(window.innerWidth - 36, 340) : Math.min(window.innerWidth * 0.44, 520);
    const midH = Math.round(midW * (9 / 16));
    const midLeft = (window.innerWidth - midW) / 2;
    const midTop = (window.innerHeight - midH) / 2;

    const expW = isMobile ? window.innerWidth - 24 : Math.min(window.innerWidth - 80, 920);
    const expH = isMobile ? Math.min(window.innerHeight - 120, Math.round(expW * 0.72)) : Math.min(window.innerHeight - 96, Math.round(expW * 0.58));
    const expLeft = (window.innerWidth - expW) / 2;
    const expTop = (window.innerHeight - expH) / 2;

    let isClosing = false;

    const cleanup = () => {
      document.removeEventListener('keydown', onKeyDown);
      backdrop.remove();
      stage.remove();
      document.body.style.overflow = '';
      if (card) card.classList.remove('is-portal-active');
      isPortalActive = false;
      triggerEl.focus();
    };

    const closePortal = () => {
      if (isClosing) return;
      isClosing = true;

      const returnRect = img.getBoundingClientRect();
      const rev = gsap.timeline({ onComplete: cleanup });

      rev
        .to(hudBar, { opacity: 0, y: 10, duration: 0.18, ease: 'power2.in' }, 0)
        .to(
          cloneCard,
          {
            left: returnRect.left,
            top: returnRect.top,
            width: returnRect.width,
            height: returnRect.height,
            rotateY: 0,
            borderColor: 'rgba(255, 51, 71, 0.45)',
            duration: 0.42,
            ease: 'power3.inOut'
          },
          0.06
        )
        .to(backdrop, { opacity: 0, duration: 0.35, ease: 'power2.out' }, 0.12)
        .to(cloneCard, { opacity: 0, duration: 0.15, ease: 'power2.out' }, 0.38);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') closePortal();
    };

    const openLink = hudBar.querySelector('#portal-open-link');
    const closeBtn = hudBar.querySelector('#portal-close-btn');

    if (closeBtn) closeBtn.addEventListener('click', closePortal);
    backdrop.addEventListener('click', closePortal);
    document.addEventListener('keydown', onKeyDown);

    const master = gsap.timeline();

    master
      .to(backdrop, { opacity: 1, duration: 0.3, ease: 'power2.out' }, 0.08)
      .to(
        cloneCard,
        {
          left: midLeft,
          top: midTop,
          width: midW,
          height: midH,
          y: -12,
          duration: 0.36,
          ease: 'power3.out'
        },
        0.12
      )
      .to(
        cloneCard,
        {
          rotateY: 360,
          y: 0,
          borderColor: '#FF6675',
          duration: 0.52,
          ease: 'power2.inOut'
        },
        0.48
      )
      .to(trail, { opacity: 0.45, duration: 0.22, ease: 'power2.out' }, 0.96)
      .to(
        cloneCard,
        {
          left: expLeft,
          top: expTop,
          width: expW,
          height: expH,
          duration: 0.45,
          ease: 'power3.out'
        },
        1.0
      )
      .to(trail, { opacity: 0, duration: 0.3, ease: 'power2.out' }, 1.25)
      .to(
        hudBar,
        {
          opacity: 1,
          y: 0,
          duration: 0.32,
          ease: 'power2.out',
          onComplete: () => {
            if (openLink) {
              gsap.fromTo(
                openLink,
                { scale: 0.94, boxShadow: '0 0 0 0 rgba(255, 51, 71, 0.55)' },
                { scale: 1, boxShadow: '0 0 18px 2px rgba(255, 51, 71, 0.25)', duration: 0.45, ease: 'back.out(1.6)' }
              );
            }
          }
        },
        1.32
      );
  };
})();
