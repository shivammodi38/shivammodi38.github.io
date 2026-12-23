(function () {
  'use strict';

  const USERNAME = 'shivammodi38';
  const USER_API = `https://api.github.com/users/${USERNAME}`;
  const REPOS_API = `https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`;
  const EVENTS_API = `https://api.github.com/users/${USERNAME}/events/public?per_page=100`;

  const statusBadge = document.getElementById('github-status-badge');
  const syncDot = document.getElementById('github-sync-dot');
  const reposEl = document.getElementById('gh-repos-count');
  const followersEl = document.getElementById('gh-followers-count');
  const starsEl = document.getElementById('gh-stars-count');
  const heatmapGrid = document.getElementById('gh-heatmap-grid');
  const heatmapScan = document.getElementById('gh-heatmap-scan');
  const heatmapSubtitle = document.getElementById('gh-heatmap-subtitle');
  const errorNote = document.getElementById('gh-error-note');
  const langBars = document.getElementById('gh-lang-bars');
  const langLegend = document.getElementById('gh-lang-legend');
  const langStatus = document.getElementById('gh-lang-status');
  const trendStatus = document.getElementById('gh-trend-status');
  const langCanvas = document.getElementById('gh-lang-chart');
  const activityCanvas = document.getElementById('gh-activity-chart');
  const isTouchDevice = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  let heatmapTooltip = null;
  if (!isTouchDevice) {
    heatmapTooltip = document.createElement('div');
    heatmapTooltip.className = 'gh-heatmap-tooltip';
    heatmapTooltip.setAttribute('role', 'tooltip');
    document.body.appendChild(heatmapTooltip);
  }
  const repoToggleBtn = document.getElementById('gh-repo-toggle');
  const repoDrawer = document.getElementById('gh-repo-drawer');
  const repoDrawerCount = document.getElementById('gh-repo-drawer-count');
  const repoPills = document.getElementById('gh-repo-pills');
  const repoNameEl = document.getElementById('gh-repo-name');
  const repoLangEl = document.getElementById('gh-repo-lang');
  const repoDescEl = document.getElementById('gh-repo-desc');
  const repoMetaEl = document.getElementById('gh-repo-meta');
  const repoLinkEl = document.getElementById('gh-repo-link');
  const repoDetailEl = document.getElementById('gh-repo-detail');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let langChartInstance = null;
  let activityChartInstance = null;
  let githubDataCache = null;
  let hasAnimatedCharts = false;
  let lineDrawProgress = 0;

  const LANG_COLORS = [
    '#FF3347',
    '#FF6675',
    '#DC2626',
    '#990F24',
    '#34D399',
    '#9CA3AF'
  ];

  function pulseSyncIndicator() {
    if (!syncDot) return;
    syncDot.classList.remove('bg-warning', 'bg-error');
    syncDot.classList.add('bg-success');
    if (!prefersReducedMotion && typeof window.gsap !== 'undefined') {
      window.gsap.fromTo(
        syncDot,
        { scale: 1, boxShadow: '0 0 0 0 rgba(52, 211, 153, 0.7)' },
        { scale: 1.35, boxShadow: '0 0 0 6px rgba(52, 211, 153, 0)', duration: 0.75, ease: 'power2.out', clearProps: 'transform,boxShadow' }
      );
    }
  }

  function animateCounter(el, targetValue) {
    if (!el || typeof targetValue !== 'number') return;
    const current = parseInt(el.textContent, 10);
    const startVal = Number.isFinite(current) ? current : 0;

    if (prefersReducedMotion || typeof window.gsap === 'undefined') {
      el.textContent = String(targetValue);
      return;
    }

    const obj = { val: startVal };
    window.gsap.to(obj, {
      val: targetValue,
      duration: 1.05,
      ease: 'power3.out',
      onUpdate: () => {
        el.textContent = String(Math.round(obj.val));
      }
    });
  }

  function renderHeatmap(events) {
    if (!heatmapGrid) return;
    heatmapGrid.innerHTML = '';

    const now = Date.now();
    const totalWeeks = 12;
    const slots = 24;
    const bucketMs = (totalWeeks * 7 * 24 * 60 * 60 * 1000) / slots;
    const counts = new Array(slots).fill(0);

    if (Array.isArray(events)) {
      events.forEach((ev) => {
        const ts = new Date(ev.created_at).getTime();
        const age = now - ts;
        if (age >= 0 && age <= totalWeeks * 7 * 24 * 60 * 60 * 1000) {
          const idx = Math.min(slots - 1, Math.floor((slots - 1) - age / bucketMs));
          if (idx >= 0) counts[idx] += 1;
        }
      });
    }

    const maxCount = Math.max(...counts, 1);

    counts.forEach((count, index) => {
      const cell = document.createElement('div');
      cell.className = 'heatmap-cell h-4 rounded-sm border border-outline opacity-0';
      if (count === 0) {
        cell.classList.add('bg-surface-container-high');
      } else if (count / maxCount < 0.35) {
        cell.classList.add('bg-primary-container');
      } else if (count / maxCount < 0.7) {
        cell.classList.add('bg-primary');
      } else {
        cell.classList.add('bg-secondary');
      }
      cell.title = `${count} public event${count === 1 ? '' : 's'} in window #${index + 1}`;
      if (heatmapTooltip) {
        const label = `${count} public event${count === 1 ? '' : 's'} · Window #${index + 1}`;
        cell.addEventListener('pointerenter', () => {
          const rect = cell.getBoundingClientRect();
          heatmapTooltip.textContent = label;
          heatmapTooltip.style.left = `${rect.left + rect.width / 2}px`;
          heatmapTooltip.style.top = `${rect.top}px`;
          heatmapTooltip.classList.add('is-visible');
        });
        cell.addEventListener('pointerleave', () => {
          heatmapTooltip.classList.remove('is-visible');
        });
      }
      heatmapGrid.appendChild(cell);
    });

    if (heatmapSubtitle) {
      const totalEvents = Array.isArray(events) ? events.length : 0;
      heatmapSubtitle.textContent = `${totalEvents} RECENT PUBLIC EVENTS`;
    }

    revealHeatmapCells();
  }

  function revealHeatmapCells() {
    if (!heatmapGrid) return;
    const cells = heatmapGrid.querySelectorAll('.heatmap-cell');
    if (prefersReducedMotion || typeof window.gsap === 'undefined') {
      cells.forEach((c) => { c.style.opacity = '1'; });
      return;
    }

    const chronological = [];
    for (let col = 0; col < 12; col++) {
      if (cells[col]) chronological.push(cells[col]);
      if (cells[col + 12]) chronological.push(cells[col + 12]);
    }

    window.gsap.fromTo(
      chronological,
      { opacity: 0, boxShadow: '0 0 0 rgba(255, 51, 71, 0)' },
      {
        opacity: 1,
        boxShadow: '0 0 6px rgba(255, 51, 71, 0.14)',
        duration: 0.38,
        stagger: 0.028,
        ease: 'power2.out',
        clearProps: 'boxShadow',
        scrollTrigger: {
          trigger: heatmapGrid,
          start: 'top 86%',
          once: true
        }
      }
    );

    if (heatmapScan) {
      window.gsap.fromTo(
        heatmapScan,
        { left: '-18%', opacity: 0 },
        {
          left: '105%',
          opacity: 0.9,
          duration: 1.05,
          ease: 'power1.inOut',
          scrollTrigger: {
            trigger: heatmapGrid,
            start: 'top 86%',
            once: true
          },
          onComplete: () => {
            heatmapScan.style.opacity = '0';
          }
        }
      );
    }
  }

  const leadingLightCrosshairPlugin = {
    id: 'leadingLightCrosshair',
    beforeDatasetsDraw(chart) {
      if (lineDrawProgress >= 1) return;
      const area = chart.chartArea;
      if (!area) return;
      const ctx = chart.ctx;
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        area.left - 6,
        area.top - 10,
        (area.right - area.left + 12) * lineDrawProgress,
        area.bottom - area.top + 20
      );
      ctx.clip();
    },
    afterDatasetsDraw(chart) {
      const ctx = chart.ctx;
      const area = chart.chartArea;
      if (!area) return;

      if (lineDrawProgress < 1) {
        ctx.restore();
        const meta = chart.getDatasetMeta(0);
        if (meta && meta.data && meta.data.length > 0) {
          const targetX = area.left + (area.right - area.left) * lineDrawProgress;
          let activePt = meta.data[0];
          for (let i = 0; i < meta.data.length; i++) {
            if (meta.data[i].x <= targetX) activePt = meta.data[i];
          }
          if (activePt) {
            ctx.save();
            const grad = ctx.createRadialGradient(activePt.x, activePt.y, 1, activePt.x, activePt.y, 14);
            grad.addColorStop(0, 'rgba(245, 247, 247, 0.95)');
            grad.addColorStop(0.35, 'rgba(255, 51, 71, 0.6)');
            grad.addColorStop(1, 'rgba(255, 51, 71, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(activePt.x, activePt.y, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      if (chart.tooltip && chart.tooltip._active && chart.tooltip._active.length > 0) {
        const activePoint = chart.tooltip._active[0].element;
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255, 51, 71, 0.45)';
        ctx.moveTo(activePoint.x, area.top);
        ctx.lineTo(activePoint.x, area.bottom);
        ctx.stroke();

        ctx.beginPath();
        ctx.setLineDash([]);
        ctx.arc(activePoint.x, activePoint.y, 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 102, 117, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  function renderOrUpdateCharts(repos, events) {
    if (typeof window.Chart === 'undefined') return;

    const langCounts = {};
    if (Array.isArray(repos)) {
      repos.forEach((repo) => {
        if (repo.language) {
          langCounts[repo.language] = (langCounts[repo.language] || 0) + 1;
        }
      });
    }

    const sortedLangs = Object.entries(langCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    if (langCanvas) {
      if (sortedLangs.length === 0) {
        if (langStatus) langStatus.textContent = 'NO LANGUAGE DATA';
      } else {
        const totalLangRepos = sortedLangs.reduce((sum, [, c]) => sum + c, 0) || 1;
        const labels = sortedLangs.map(([l]) => l);
        const values = sortedLangs.map(([, c]) => c);
        const pcts = values.map((v) => Math.round((v / totalLangRepos) * 100));
        const palette = labels.map((_, i) => LANG_COLORS[i % LANG_COLORS.length]);

        if (langBars) {
          langBars.innerHTML = '';
          pcts.forEach((pct, i) => {
            const seg = document.createElement('div');
            seg.className = 'h-full';
            seg.style.background = palette[i];
            seg.style.width = prefersReducedMotion || typeof window.gsap === 'undefined' ? `${pct}%` : '0%';
            langBars.appendChild(seg);
            if (!prefersReducedMotion && typeof window.gsap !== 'undefined') {
              window.gsap.to(seg, {
                width: `${pct}%`,
                duration: 0.85,
                delay: i * 0.08,
                ease: 'power3.out'
              });
            }
          });
        }

        if (langLegend) {
          langLegend.innerHTML = labels
            .map((label, i) => `<span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full" style="background:${palette[i]}"></span><span>${label}</span> <span class="gh-lang-pct text-glow tabular-nums" data-target="${pcts[i]}">${prefersReducedMotion || typeof window.gsap === 'undefined' ? pcts[i] : 0}%</span></span>`)
            .join('');

          if (!prefersReducedMotion && typeof window.gsap !== 'undefined') {
            langLegend.querySelectorAll('.gh-lang-pct').forEach((el, i) => {
              const target = parseInt(el.getAttribute('data-target') || '0', 10);
              const obj = { val: 0 };
              window.gsap.to(obj, {
                val: target,
                duration: 0.85,
                delay: i * 0.08,
                ease: 'power3.out',
                onUpdate: () => {
                  el.textContent = `${Math.round(obj.val)}%`;
                }
              });
            });
          }
        }

        if (langChartInstance) {
          langChartInstance.data.labels = labels;
          langChartInstance.data.datasets[0].data = values;
          langChartInstance.data.datasets[0].backgroundColor = palette;
          langChartInstance.update('active');
        } else {
          langChartInstance = new window.Chart(langCanvas.getContext('2d'), {
            type: 'doughnut',
            data: {
              labels,
              datasets: [{
                data: values,
                backgroundColor: palette,
                borderColor: '#121316',
                borderWidth: 2
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '65%',
              animation: {
                duration: prefersReducedMotion ? 0 : 950,
                easing: 'easeOutQuart'
              },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: '#08090B',
                  borderColor: '#392027',
                  borderWidth: 1,
                  titleColor: '#F5F7F7',
                  bodyColor: '#9CA3AF'
                }
              }
            }
          });
        }
      }
    }

    if (activityCanvas) {
      const weekBuckets = [0, 0, 0, 0, 0, 0];
      const now = Date.now();
      const weekMs = 7 * 24 * 60 * 60 * 1000;

      if (Array.isArray(events)) {
        events.forEach((ev) => {
          const age = now - new Date(ev.created_at).getTime();
          const weekIdx = Math.floor(age / weekMs);
          if (weekIdx >= 0 && weekIdx < 6) {
            weekBuckets[5 - weekIdx] += 1;
          }
        });
      }

      const weekLabels = ['W-5', 'W-4', 'W-3', 'W-2', 'W-1', 'Now'];

      if (activityChartInstance) {
        activityChartInstance.data.labels = weekLabels;
        activityChartInstance.data.datasets[0].data = weekBuckets;
        activityChartInstance.update('active');
      } else {
        lineDrawProgress = prefersReducedMotion || typeof window.gsap === 'undefined' ? 1 : 0;

        activityChartInstance = new window.Chart(activityCanvas.getContext('2d'), {
          type: 'line',
          data: {
            labels: weekLabels,
            datasets: [{
              label: 'Public Events',
              data: weekBuckets,
              borderColor: '#FF3347',
              backgroundColor: 'rgba(255, 51, 71, 0.14)',
              pointBackgroundColor: '#FF6675',
              pointBorderColor: '#08090B',
              pointRadius: 3.5,
              pointHoverRadius: 5.5,
              borderWidth: 2,
              fill: true,
              tension: 0.35
            }]
          },
          plugins: [leadingLightCrosshairPlugin],
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
              mode: 'index',
              intersect: false
            },
            animation: {
              duration: prefersReducedMotion ? 0 : 400
            },
            scales: {
              x: {
                grid: { color: 'rgba(57, 32, 39, 0.35)' },
                ticks: { color: '#9CA3AF', font: { family: 'JetBrains Mono', size: 10 } }
              },
              y: {
                beginAtZero: true,
                suggestedMax: 5,
                grid: { color: 'rgba(57, 32, 39, 0.35)' },
                ticks: {
                  precision: 0,
                  color: '#9CA3AF',
                  font: { family: 'JetBrains Mono', size: 10 }
                }
              }
            },
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: '#08090B',
                borderColor: '#FF3347',
                borderWidth: 1,
                titleColor: '#F5F7F7',
                bodyColor: '#9CA3AF',
                padding: 8
              }
            }
          }
        });

        if (lineDrawProgress < 1 && typeof window.gsap !== 'undefined') {
          const progObj = { val: 0 };
          window.gsap.to(progObj, {
            val: 1,
            duration: 1.25,
            ease: 'power2.out',
            onUpdate: () => {
              lineDrawProgress = progObj.val;
              if (activityChartInstance) activityChartInstance.draw();
            },
            onComplete: () => {
              lineDrawProgress = 1;
              if (activityChartInstance) activityChartInstance.draw();
            }
          });
        }
      }
    }
  }

  function selectRepo(repo, activeBtn) {
    if (!repo) return;
    if (repoPills) {
      repoPills.querySelectorAll('.repo-pill').forEach((btn) => btn.classList.remove('is-active'));
    }
    if (activeBtn) activeBtn.classList.add('is-active');

    if (repoNameEl) repoNameEl.textContent = repo.name || 'Repository';
    if (repoLangEl) repoLangEl.textContent = repo.language || 'Markdown / Config';
    if (repoDescEl) repoDescEl.textContent = repo.description || 'No description provided on GitHub.';
    if (repoMetaEl) {
      const updated = repo.updated_at ? new Date(repo.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
      repoMetaEl.textContent = `Stars: ${repo.stargazers_count || 0} · Forks: ${repo.forks_count || 0}${updated ? ` · Updated ${updated}` : ''}`;
    }
    if (repoLinkEl && repo.html_url) repoLinkEl.href = repo.html_url;

    if (!prefersReducedMotion && typeof window.gsap !== 'undefined' && repoDetailEl) {
      window.gsap.fromTo(repoDetailEl, { opacity: 0.4, y: 6 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' });
    }
  }

  function populateRepoInspector(repos) {
    if (!repoPills || !Array.isArray(repos)) return;
    repoPills.innerHTML = '';
    if (repoDrawerCount) repoDrawerCount.textContent = `${repos.length} PUBLIC REPOSITORIES`;

    repos.forEach((repo, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repo-pill font-mono text-mono-sm bg-surface-container-high text-on-surface-variant border border-outline rounded-full px-gutter-sm py-gutter-xs hover:border-primary hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary';
      btn.textContent = repo.name;
      btn.addEventListener('click', () => selectRepo(repo, btn));
      repoPills.appendChild(btn);
      if (idx === 0) selectRepo(repo, btn);
    });
  }

  if (repoToggleBtn && repoDrawer) {
    repoToggleBtn.addEventListener('click', () => {
      const willOpen = repoDrawer.hidden;
      if (willOpen) {
        repoDrawer.hidden = false;
        repoToggleBtn.setAttribute('aria-expanded', 'true');
        repoToggleBtn.textContent = 'CLOSE';
        if (!prefersReducedMotion && typeof window.gsap !== 'undefined') {
          window.gsap.fromTo(repoDrawer, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
        }
      } else {
        repoDrawer.hidden = true;
        repoToggleBtn.setAttribute('aria-expanded', 'false');
        repoToggleBtn.textContent = 'INSPECT';
      }
    });
  }

  function matchProjectRepoLinks(repos) {
    if (!Array.isArray(repos)) return;
    const cards = document.querySelectorAll('[data-repo-match]');
    cards.forEach((card) => {
      const key = card.getAttribute('data-repo-match').toLowerCase();
      const matched = repos.find((r) => r.name.toLowerCase().includes(key));
      if (matched) {
        const ghLink = card.querySelector('[data-project-github]');
        const demoLink = card.querySelector('[data-project-demo]');
        if (ghLink && matched.html_url) {
          ghLink.href = matched.html_url;
        }
        if (demoLink && matched.homepage) {
          demoLink.href = matched.homepage;
        }
      }
    });
  }

  function handleError(message) {
    if (statusBadge) {
      statusBadge.textContent = 'API UNAVAILABLE // GRACEFUL FALLBACK';
      statusBadge.classList.remove('text-glow');
      statusBadge.classList.add('text-warning');
    }
    if (syncDot) {
      syncDot.classList.remove('bg-success');
      syncDot.classList.add('bg-warning');
    }
    if (errorNote) {
      errorNote.textContent = message;
      errorNote.hidden = false;
    }
    if (langStatus) langStatus.textContent = 'UNAVAILABLE';
    if (trendStatus) trendStatus.textContent = 'UNAVAILABLE';
    if (!hasAnimatedCharts) renderHeatmap([]);
  }

  async function loadGitHubTelemetry(isRefresh) {
    if (!isRefresh && statusBadge) statusBadge.textContent = 'LOADING // @shivammodi38';

    try {
      const [userRes, reposRes, eventsRes] = await Promise.all([
        fetch(USER_API),
        fetch(REPOS_API),
        fetch(EVENTS_API)
      ]);

      if (userRes.status === 403 || userRes.status === 429) {
        handleError('GitHub public API rate limit reached. Live metrics will resume automatically once the hourly quota resets.');
        return;
      }

      if (!userRes.ok) {
        handleError(`Unable to load GitHub telemetry (HTTP ${userRes.status}).`);
        return;
      }

      const user = await userRes.json();
      const repos = reposRes.ok ? await reposRes.json() : [];
      const events = eventsRes.ok ? await eventsRes.json() : [];

      const totalStars = Array.isArray(repos)
        ? repos.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0)
        : 0;

      githubDataCache = { user, repos, events, totalStars };

      if (statusBadge) {
        statusBadge.textContent = `LIVE TELEMETRY // @${user.login || USERNAME}`;
        statusBadge.classList.remove('text-warning');
        statusBadge.classList.add('text-glow');
      }

      pulseSyncIndicator();
      matchProjectRepoLinks(repos);
      populateRepoInspector(repos);

      if (isRefresh && hasAnimatedCharts) {
        animateCounter(reposEl, githubDataCache.user.public_repos ?? 0);
        animateCounter(followersEl, githubDataCache.user.followers ?? 0);
        animateCounter(starsEl, githubDataCache.totalStars ?? 0);
        renderOrUpdateCharts(githubDataCache.repos, githubDataCache.events);
        return;
      }

      renderHeatmap(events);

      const githubSection = document.getElementById('github');
      const triggerTelemetry = () => {
        if (hasAnimatedCharts || !githubDataCache) return;
        hasAnimatedCharts = true;
        animateCounter(reposEl, githubDataCache.user.public_repos ?? 0);
        animateCounter(followersEl, githubDataCache.user.followers ?? 0);
        animateCounter(starsEl, githubDataCache.totalStars ?? 0);
        renderOrUpdateCharts(githubDataCache.repos, githubDataCache.events);
      };

      if (typeof window.ScrollTrigger !== 'undefined' && typeof window.gsap !== 'undefined' && githubSection) {
        window.ScrollTrigger.create({
          trigger: githubSection,
          start: 'top 84%',
          once: true,
          onEnter: triggerTelemetry
        });
      } else if ('IntersectionObserver' in window && githubSection) {
        const obs = new IntersectionObserver(
          (entries) => {
            if (entries[0]?.isIntersecting) {
              triggerTelemetry();
              obs.disconnect();
            }
          },
          { threshold: 0.15 }
        );
        obs.observe(githubSection);
      } else {
        triggerTelemetry();
      }
    } catch (_err) {
      handleError('Network error while contacting GitHub API. Showing empty telemetry slots.');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadGitHubTelemetry(false);
    setInterval(() => {
      if (!document.hidden) loadGitHubTelemetry(true);
    }, 300000);
  });
})();
