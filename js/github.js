(function () {
  'use strict';

  const USERNAME = 'shivammodi38';
  const USER_API = `https://api.github.com/users/${USERNAME}`;
  const REPOS_API = `https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`;
  const EVENTS_API = `https://api.github.com/users/${USERNAME}/events/public?per_page=100`;

  const statusBadge = document.getElementById('github-status-badge');
  const reposEl = document.getElementById('gh-repos-count');
  const followersEl = document.getElementById('gh-followers-count');
  const starsEl = document.getElementById('gh-stars-count');
  const heatmapGrid = document.getElementById('gh-heatmap-grid');
  const heatmapSubtitle = document.getElementById('gh-heatmap-subtitle');
  const errorNote = document.getElementById('gh-error-note');
  const langLegend = document.getElementById('gh-lang-legend');
  const langStatus = document.getElementById('gh-lang-status');
  const trendStatus = document.getElementById('gh-trend-status');
  const langCanvas = document.getElementById('gh-lang-chart');
  const activityCanvas = document.getElementById('gh-activity-chart');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let langChartInstance = null;
  let activityChartInstance = null;
  let githubDataCache = null;
  let hasAnimatedCharts = false;

  const LANG_COLORS = [
    '#00C2C7',
    '#FFAA33',
    '#008B95',
    '#E8A04B',
    '#34D399',
    '#9CAEB0'
  ];

  function animateCounter(el, targetValue) {
    if (!el || typeof targetValue !== 'number') return;
    if (prefersReducedMotion || typeof window.gsap === 'undefined') {
      el.textContent = String(targetValue);
      return;
    }
    const obj = { val: 0 };
    window.gsap.to(obj, {
      val: targetValue,
      duration: 1.15,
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

    window.gsap.to(cells, {
      opacity: 1,
      scale: 1,
      duration: 0.35,
      stagger: 0.025,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: heatmapGrid,
        start: 'top 88%',
        once: true
      }
    });
  }

  function renderCharts(repos, events) {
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
      if (langChartInstance) langChartInstance.destroy();

      if (sortedLangs.length === 0) {
        if (langStatus) langStatus.textContent = 'NO LANGUAGE DATA';
      } else {
        const labels = sortedLangs.map(([l]) => l);
        const values = sortedLangs.map(([, c]) => c);
        const palette = labels.map((_, i) => LANG_COLORS[i % LANG_COLORS.length]);

        if (langLegend) {
          langLegend.innerHTML = labels
            .map((label, i) => `<span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full" style="background:${palette[i]}"></span>${label} (${values[i]})</span>`)
            .join('');
        }

        langChartInstance = new window.Chart(langCanvas.getContext('2d'), {
          type: 'doughnut',
          data: {
            labels,
            datasets: [{
              data: values,
              backgroundColor: palette,
              borderColor: '#0D191B',
              borderWidth: 2
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            animation: {
              duration: prefersReducedMotion ? 0 : 900
            },
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: '#090F10',
                borderColor: '#164447',
                borderWidth: 1,
                titleColor: '#F5F7F7',
                bodyColor: '#9CAEB0'
              }
            }
          }
        });
      }
    }

    if (activityCanvas) {
      if (activityChartInstance) activityChartInstance.destroy();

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
      activityChartInstance = new window.Chart(activityCanvas.getContext('2d'), {
        type: 'line',
        data: {
          labels: weekLabels,
          datasets: [{
            label: 'Public Events',
            data: weekBuckets,
            borderColor: '#00C2C7',
            backgroundColor: 'rgba(0, 194, 199, 0.14)',
            pointBackgroundColor: '#FFAA33',
            pointBorderColor: '#090F10',
            pointRadius: 3.5,
            borderWidth: 2,
            fill: true,
            tension: 0.35
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: prefersReducedMotion ? 0 : 950
          },
          scales: {
            x: {
              grid: { color: 'rgba(22, 68, 71, 0.35)' },
              ticks: { color: '#9CAEB0', font: { family: 'JetBrains Mono', size: 10 } }
            },
            y: {
              beginAtZero: true,
              suggestedMax: 5,
              grid: { color: 'rgba(22, 68, 71, 0.35)' },
              ticks: {
                precision: 0,
                color: '#9CAEB0',
                font: { family: 'JetBrains Mono', size: 10 }
              }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#090F10',
              borderColor: '#164447',
              borderWidth: 1,
              titleColor: '#F5F7F7',
              bodyColor: '#9CAEB0'
            }
          }
        }
      });
    }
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
    if (errorNote) {
      errorNote.textContent = message;
      errorNote.hidden = false;
    }
    if (langStatus) langStatus.textContent = 'UNAVAILABLE';
    if (trendStatus) trendStatus.textContent = 'UNAVAILABLE';
    renderHeatmap([]);
  }

  async function loadGitHubTelemetry() {
    if (statusBadge) statusBadge.textContent = 'LOADING // @shivammodi38';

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

      matchProjectRepoLinks(repos);
      renderHeatmap(events);

      const githubSection = document.getElementById('github');
      const triggerTelemetry = () => {
        if (hasAnimatedCharts || !githubDataCache) return;
        hasAnimatedCharts = true;
        animateCounter(reposEl, githubDataCache.user.public_repos ?? 0);
        animateCounter(followersEl, githubDataCache.user.followers ?? 0);
        animateCounter(starsEl, githubDataCache.totalStars ?? 0);
        renderCharts(githubDataCache.repos, githubDataCache.events);
      };

      if ('IntersectionObserver' in window && githubSection) {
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

  document.addEventListener('DOMContentLoaded', loadGitHubTelemetry);
})();
