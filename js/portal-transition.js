(function () {
  'use strict';

  const PROJECT_DESTINATIONS = {
    caresphere: { live: 'https://shivammodi38.github.io/CareSphere/' },
    fasalbudget: { live: 'https://shivammodi38.github.io/fasalbudget/' },
    techquest: { live: 'https://github.com/shivammodi38/collage_web_site' },
    lastbell: { live: 'https://github.com/shivammodi38?tab=repositories' }
  };

  let isPortalActive = false;

  window.launchProjectPortal = function launchProjectPortal(key, triggerEl) {
    if (isPortalActive) return;
    const dest = PROJECT_DESTINATIONS[key];
    if (!dest) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasGSAP = typeof window.gsap !== 'undefined';

    if (prefersReducedMotion || !hasGSAP) {
      if (dest.live) {
        window.open(dest.live, '_blank', 'noopener,noreferrer');
      } else if (typeof window.openProjectModalByKey === 'function') {
        window.openProjectModalByKey(key, triggerEl);
      }
      return;
    }

    const card = triggerEl.closest('.project-card');
    const img = triggerEl.querySelector('img');
    if (!img) return;

    const newTab = dest.live ? window.open('', '_blank') : null;
    if (newTab) {
      try {
        newTab.opener = null;
      } catch (_e) {}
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
      if (dest.live) {
        if (newTab && !newTab.closed) {
          newTab.location.href = dest.live;
        } else {
          window.open(dest.live, '_blank', 'noopener,noreferrer');
        }
      }

      gsap.to([backdrop, cloneCard], {
        opacity: 0,
        duration: 0.3,
        ease: 'power2.out',
        onComplete: () => {
          cleanup();
          if (!dest.live && typeof window.openProjectModalByKey === 'function') {
            window.openProjectModalByKey(key, triggerEl);
          }
        }
      });
    }, 1.58);
  };
})();
