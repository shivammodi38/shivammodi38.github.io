(function () {
  'use strict';

  const PROJECT_DESTINATIONS = {
    caresphere: { title: 'CareSphere', live: 'https://shivammodi38.github.io/CareSphere/' },
    fasalbudget: { title: 'FasalBudget', live: 'https://shivammodi38.github.io/fasalbudget/' },
    techquest: { title: 'TechQuest 2027', live: 'https://github.com/shivammodi38/collage_web_site' },
    lastbell: { title: 'The Last Bell', live: 'https://github.com/shivammodi38?tab=repositories' }
  };

  let isPortalActive = false;

  function showBlockedTabFallback(title, url) {
    const existing = document.getElementById('portal-popup-fallback');
    if (existing) existing.remove();

    const bar = document.createElement('div');
    bar.id = 'portal-popup-fallback';
    bar.setAttribute('role', 'status');
    bar.className = 'fixed bottom-5 right-5 z-[110] bg-surface-container border border-outline-glow rounded-lg px-gutter-md py-gutter-sm flex items-center gap-gutter-md card-glow-shadow';
    bar.innerHTML = `<span class="font-body text-body-sm text-on-surface">Popup blocked for <strong>${title}</strong></span><a href="${url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-gutter-xs bg-primary text-on-primary font-label text-label-sm px-gutter-sm py-gutter-xs rounded hover:bg-secondary transition-colors">Open Project</a><button type="button" aria-label="Dismiss" class="text-on-surface-variant hover:text-on-surface font-mono text-mono-sm px-1">&times;</button>`;

    const close = () => bar.remove();
    bar.querySelector('button').addEventListener('click', close);
    bar.querySelector('a').addEventListener('click', () => setTimeout(close, 150));
    document.body.appendChild(bar);
  }

  window.launchProjectPortal = function launchProjectPortal(key, triggerEl) {
    if (isPortalActive) return;
    const dest = PROJECT_DESTINATIONS[key];
    if (!dest) return;

    const newTab = window.open('about:blank', '_blank');
    if (newTab) {
      try {
        newTab.opener = null;
      } catch (_e) {}
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasGSAP = typeof window.gsap !== 'undefined';

    if (prefersReducedMotion || !hasGSAP) {
      if (newTab && !newTab.closed) {
        newTab.location.href = dest.live;
      } else {
        showBlockedTabFallback(dest.title, dest.live);
      }
      return;
    }

    const card = triggerEl.closest('.project-card');
    const img = triggerEl.querySelector('img');
    if (!img) {
      if (newTab && !newTab.closed) newTab.location.href = dest.live;
      return;
    }

    isPortalActive = true;
    const gsap = window.gsap;
    const hasFlip = typeof window.Flip !== 'undefined';
    if (hasFlip) gsap.registerPlugin(window.Flip);

    const rect = img.getBoundingClientRect();

    if (typeof window.triggerEnergyOrbImpact === 'function') {
      window.triggerEnergyOrbImpact(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
    }
    if (card) card.classList.add('is-portal-active');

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

    const cloneImg = document.createElement('img');
    cloneImg.src = img.currentSrc || img.src;
    cloneImg.alt = img.alt || '';
    cloneCard.appendChild(cloneImg);

    const trail = document.createElement('div');
    trail.className = 'portal-energy-trail';
    cloneCard.appendChild(trail);

    stage.appendChild(cloneCard);

    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const centerW = isMobile ? Math.min(window.innerWidth - 32, 360) : Math.min(window.innerWidth * 0.56, 680);
    const centerH = Math.round(centerW * (9 / 16));
    const centerLeft = (window.innerWidth - centerW) / 2;
    const centerTop = (window.innerHeight - centerH) / 2;

    const cleanup = () => {
      backdrop.remove();
      stage.remove();
      if (card) card.classList.remove('is-portal-active');
      isPortalActive = false;
    };

    const master = gsap.timeline();

    master.to(backdrop, {
      opacity: 1,
      duration: 0.3,
      ease: 'power2.out'
    }, 0.15);

    if (hasFlip) {
      const flipState = window.Flip.getState(cloneCard);
      cloneCard.style.left = `${centerLeft}px`;
      cloneCard.style.top = `${centerTop}px`;
      cloneCard.style.width = `${centerW}px`;
      cloneCard.style.height = `${centerH}px`;

      master.add(
        window.Flip.from(flipState, {
          duration: 0.32,
          ease: 'power3.out'
        }),
        0.2
      );
    } else {
      master.to(cloneCard, {
        left: centerLeft,
        top: centerTop,
        width: centerW,
        height: centerH,
        duration: 0.32,
        ease: 'power3.out'
      }, 0.2);
    }

    master.to(cloneCard, {
      rotateY: 360,
      borderColor: '#FF6675',
      duration: 0.5,
      ease: 'power2.inOut'
    }, 0.52);

    master.to(trail, {
      opacity: 0.75,
      duration: 0.25,
      ease: 'power2.out'
    }, 0.98);

    const targetScale = Math.max(window.innerWidth / centerW, window.innerHeight / centerH) * 1.12;
    master.to(cloneCard, {
      scale: targetScale,
      filter: 'blur(2px)',
      opacity: 0.92,
      duration: 0.55,
      ease: 'power3.in'
    }, 1.02);

    master.add(() => {
      if (newTab && !newTab.closed) {
        newTab.location.href = dest.live;
      } else {
        showBlockedTabFallback(dest.title, dest.live);
      }

      gsap.to([backdrop, cloneCard], {
        opacity: 0,
        duration: 0.3,
        ease: 'power2.out',
        onComplete: cleanup
      });
    }, 1.58);
  };
})();
