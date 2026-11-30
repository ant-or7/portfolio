/* ==========================================================
   Antor — Portfolio Interactions & Apple Fluid Interface Engine
   Crafted with WWDC Fluid Interface principles:
   - Zero latency feedback on pointer-down
   - Direct 1:1 manipulation with velocity handoff
   - Interruptible springs & Apple momentum projection
   - Multi-sensory feedback: Web Audio Taptic micro-clicks + haptics
   - VisionOS specular dynamic rim lighting
   - Circular View Transition theme morphing
   - Interactive living micro-tools (CC Calculator & Market Scrubber)
   ========================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ==========================================================
     1. Apple Taptic Audio & Haptic Engine (Zero Dependencies)
     Synthesizes subtle 8–18ms organic mechanical clicks & chimes
     ========================================================== */
  const taptic = (() => {
    let ctx = null;
    const init = () => {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume();
      }
    };

    const click = (type = 'tick') => {
      if (reduceMotion.matches) return;
      try {
        init();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        if (type === 'tick') {
          // Ultra-short 10ms mechanical tick (Apple Watch crown style)
          osc.frequency.setValueAtTime(1200, now);
          osc.frequency.exponentialRampToValueAtTime(320, now + 0.012);
          gain.gain.setValueAtTime(0.035, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.014);
        } else if (type === 'snap') {
          // Subtle soft woody snap for carousel card alignment
          osc.frequency.setValueAtTime(750, now);
          osc.frequency.exponentialRampToValueAtTime(180, now + 0.02);
          gain.gain.setValueAtTime(0.045, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.022);
        } else if (type === 'success') {
          // Clean 2-tone feedback chime
          const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
          const g1 = ctx.createGain(), g2 = ctx.createGain();
          o1.frequency.setValueAtTime(587.33, now);       // D5
          o2.frequency.setValueAtTime(880, now + 0.05);    // A5
          g1.gain.setValueAtTime(0.03, now);
          g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
          g2.gain.setValueAtTime(0.04, now + 0.05);
          g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
          o1.connect(g1); g1.connect(ctx.destination);
          o2.connect(g2); g2.connect(ctx.destination);
          o1.start(now); o1.stop(now + 0.12);
          o2.start(now + 0.05); o2.stop(now + 0.22);
        }
      } catch (e) {}

      // Hardware vibration where supported (phones/tablets)
      if (navigator.vibrate) {
        try {
          if (type === 'tick') navigator.vibrate(6);
          else if (type === 'snap') navigator.vibrate(10);
          else if (type === 'success') navigator.vibrate([8, 40, 12]);
        } catch (e) {}
      }
    };

    return { click, init };
  })();

  // Prime Web Audio on first gesture
  window.addEventListener('pointerdown', () => taptic.init(), { once: true });

  /* ---------- Button arrows: wrap so they can animate on hover ---------- */
  const arrowKind = { '↗': 'out', '→': 'right', '↓': 'down', '↑': 'up' };
  document.querySelectorAll('.btn, .card-link, .footer a, .socials a').forEach((el) => {
    const last = el.lastChild;
    if (!last || last.nodeType !== 3) return;
    const m = last.textContent.match(/\s*([↗→↓↑])\s*$/);
    if (!m) return;
    last.textContent = last.textContent.slice(0, m.index) + ' ';
    const s = document.createElement('span');
    s.className = `arrow arrow--${arrowKind[m[1]]}`;
    s.setAttribute('aria-hidden', 'true');
    s.textContent = m[1];
    el.appendChild(s);
  });

  /* ---------- Email: assemble the address in the browser (keeps it away from spam bots) ---------- */
  const emailBtn = document.querySelector('.email-copy');
  if (emailBtn) {
    const { u, d, t } = emailBtn.dataset;
    const address = `${u}@${d}.${t}`;
    emailBtn.dataset.email = address;
    emailBtn.querySelector('.email-text').textContent = address;
  }

  /* ---------- Copy email with Taptic success sound ---------- */
  if (emailBtn) {
    const hint = emailBtn.querySelector('.email-hint');
    let resetTimer;
    emailBtn.addEventListener('click', async () => {
      const email = emailBtn.dataset.email;
      try {
        await navigator.clipboard.writeText(email);
        hint.textContent = 'Copied';
        taptic.click('success');
      } catch (e) {
        const range = document.createRange();
        range.selectNodeContents(emailBtn.querySelector('.email-text'));
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
        hint.textContent = 'Selected';
        taptic.click('tick');
      }
      emailBtn.classList.add('is-copied');
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        emailBtn.classList.remove('is-copied');
        hint.textContent = 'Copy';
      }, 1800);
    });
  }

  /* ---------- Footer year ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Dynamic AIUB Semester & Academic Year Engine ---------- */
  const getAIUBSemester = (d = new Date()) => {
    const y = d.getFullYear();
    const m = d.getMonth(); // 0 = Jan, 11 = Dec
    const day = d.getDate();

    let season = '';
    let acadYear = '';

    // AIUB Academic Calendar:
    // Fall: late Sep (~Sep 20) through mid Jan (< Jan 20)
    // Spring: late Jan (>= Jan 20) through May
    // Summer: June through mid Sep (< Sep 20)
    if (m === 0 && day < 20) {
      season = 'Fall';
      acadYear = `${y - 1}–${String(y).slice(2)}`;
    } else if ((m === 0 && day >= 20) || (m >= 1 && m <= 4)) {
      season = 'Spring';
      acadYear = `${y - 1}–${String(y).slice(2)}`;
    } else if (m >= 5 && (m < 8 || (m === 8 && day < 20))) {
      season = 'Summer';
      acadYear = `${y - 1}–${String(y).slice(2)}`;
    } else {
      season = 'Fall';
      acadYear = `${y}–${String(y + 1).slice(2)}`;
    }

    return {
      season,
      acadYear,
      full: `${season} ${acadYear}`
    };
  };

  const semInfo = getAIUBSemester();

  document.querySelectorAll('.aiub-semester-text').forEach((el) => {
    el.textContent = semInfo.full;
  });

  /* ==========================================================
     2. Circular View Transition Theme Toggle (iOS Control Center style)
     ========================================================== */
  const toggle = document.querySelector('.theme-toggle');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches;

  const performThemeToggle = (e) => {
    const next = isDark() ? 'light' : 'dark';
    taptic.click('tick');

    const updateDOM = () => {
      root.dataset.theme = next;
      toggle.classList.remove('is-switching');
      void toggle.offsetWidth;
      toggle.classList.add('is-switching');
      try { localStorage.setItem('theme', next); } catch (err) {}
    };

    if (!document.startViewTransition || reduceMotion.matches) {
      updateDOM();
      return;
    }

    const rect = toggle.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = document.startViewTransition(() => {
      updateDOM();
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${maxRadius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)'
        }
      );
    });
  };

  toggle?.addEventListener('click', performThemeToggle);

  /* ---------- Nav: shadow on scroll + active section ---------- */
  const nav = document.querySelector('.nav');
  const onScrollNav = () => nav?.classList.toggle('is-scrolled', window.scrollY > 24);
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  const links = [...document.querySelectorAll('.nav-links a')];
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['top', 'about', 'work', 'skills', 'journey', 'contact'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) sectionObserver.observe(el);
  });

  /* ---------- Nav: tuck away while scrolling down, return on scroll up ---------- */
  const navWrap = document.querySelector('.nav-wrap');
  if (navWrap) {
    let lastY = window.scrollY;
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      const dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      const hide = dy > 0 && y > 400 && !navWrap.contains(document.activeElement);
      navWrap.classList.toggle('is-hidden', hide);
      lastY = y;
    }, { passive: true });
  }

  /* ---------- Reveal on scroll ---------- */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach((el) => {
    const siblings = el.parentElement ? [...el.parentElement.children].filter((c) => c.classList.contains('reveal')) : [];
    el.style.transitionDelay = Math.min(siblings.indexOf(el), 4) * 70 + 'ms';
    revealObserver.observe(el);
  });

  /* ---------- Hero name: letter split for intro ---------- */
  const stage = document.querySelector('.hero-stage');
  const heroName = document.querySelector('.hero-name');
  if (heroName) {
    heroName.innerHTML = [...heroName.textContent.trim()]
      .map((c, i) => `<span class="ch" aria-hidden="true" style="--i:${i}">${c}</span>`).join('');
  }

  /* ---------- Section titles: wrap into slide-up mask ---------- */
  document.querySelectorAll('.title').forEach((t) => {
    t.innerHTML = `<span class="mask"><span>${t.innerHTML}</span></span>`;
  });

  /* ---------- Skill chips: index for staggered reveal ---------- */
  document.querySelectorAll('.chips').forEach((list) => {
    [...list.children].forEach((li, i) => li.style.setProperty('--i', i));
  });

  /* ---------- Hero name: size it so it spans stage edge to edge ---------- */
  if (stage && heroName) {
    // Set on .hero (not just the stage) so the photo cap and tagline layout can use it too
    const sizeHost = stage.closest('.hero') || stage;
    const fitName = () => {
      sizeHost.style.setProperty('--name-fs', '100px');
      const w100 = heroName.getBoundingClientRect().width;
      const target = stage.clientWidth - 16;
      if (w100 > 0) sizeHost.style.setProperty('--name-fs', (target / (w100 / 100)).toFixed(2) + 'px');
    };
    fitName();
    window.addEventListener('resize', fitName);
    document.fonts?.ready.then(fitName);
  }

  /* ---------- Hero market line: Catmull-Rom curve & draw-in ---------- */
  const hero = document.querySelector('.hero');
  const chart = document.querySelector('.hero-chart');
  if (hero && chart) {
    const W = 1200, H = 160, PAD = 50;
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const N = 46;
    const rawPts = [];
    let y = 120;
    for (let i = 0; i < N; i++) {
      y += (rand() - 0.62) * 22;
      y = clamp(y, 18, 145);
      rawPts.push([(i / (N - 1)) * W, y]);
    }
    rawPts[N - 1][1] = Math.min(rawPts[N - 1][1], 30);

    const pts = [
      [-PAD, rawPts[0][1]],
      ...rawPts,
      [W + PAD, rawPts[rawPts.length - 1][1]]
    ];

    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    chart.querySelector('.chart-line').setAttribute('d', d);
    chart.querySelector('.chart-area').setAttribute('d', `${d} L${W + PAD + 20},${H} L${-PAD - 20},${H} Z`);
    chart.querySelector('.chart-ground').setAttribute('d', `${d} L${W + PAD + 40},${H} L${-PAD - 40},${H} Z`);

    const clipRect = chart.querySelector('.chart-clip');
    const dot = chart.querySelector('.chart-dot');
    const yAt = (x) => {
      const i = clamp(Math.floor((x / W) * (N - 1)), 0, N - 2);
      const t = (x - rawPts[i][0]) / (rawPts[i + 1][0] - rawPts[i][0]);
      return rawPts[i][1] + (rawPts[i + 1][1] - rawPts[i][1]) * t;
    };
    const place = (x) => {
      clipRect.setAttribute('width', (x + 72 + (x / W) * 60).toFixed(1));
      dot.style.left = clamp((x / W) * 100, 0, 100) + '%';
      dot.style.top = clamp((yAt(x) / H) * 100, 0, 100) + '%';
    };

    if (reduceMotion.matches) {
      place(W);
      hero.classList.add('is-drawn');
    } else {
      const dur = 1800, delay = 350;
      let start = null;
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      const step = (now) => {
        if (start === null) start = now + delay;
        const t = clamp((now - start) / dur, 0, 1);
        place(ease(t) * W);
        if (t > 0.05) hero.classList.add('is-drawn');
        if (t < 1) requestAnimationFrame(step);
      };
      place(0);
      requestAnimationFrame(step);
    }
  }

  /* ---------- Hero depth parallax ---------- */
  const heroPhoto = document.querySelector('.hero-photo');
  if (hero && heroName && heroPhoto) {
    let ticking = false;
    const depth = () => {
      ticking = false;
      if (reduceMotion.matches) return;
      const y = window.scrollY;
      const h = hero.offsetHeight;
      if (y > h) return;
      const p = y / h;
      heroName.style.translate = `0 ${y * 0.35}px`;
      heroName.style.opacity = String(1 - p * 0.9);
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(depth); }
    }, { passive: true });
    depth();
  }

  /* ==========================================================
     3. VisionOS Specular Glass Rim Lighting & Card 3D Tilt
     ========================================================== */
  const specularTargets = document.querySelectorAll('.card, .tile, .about-card');
  specularTargets.forEach((target) => {
    target.addEventListener('pointermove', (e) => {
      if (!finePointer.matches) return;
      const r = target.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      target.style.setProperty('--mouse-x', `${x}px`);
      target.style.setProperty('--mouse-y', `${y}px`);

      if (target.classList.contains('card') && !e.buttons && !reduceMotion.matches) {
        const px = x / r.width;
        const py = y / r.height;
        target.classList.add('is-tilting');
        target.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 6}deg) rotateY(${(px - 0.5) * 8}deg) translateY(-4px)`;
        target.style.setProperty('--mx', `${px * 100}%`);
        target.style.setProperty('--my', `${py * 100}%`);
      }
    });

    target.addEventListener('pointerleave', () => {
      if (target.classList.contains('card')) {
        target.classList.remove('is-tilting');
        target.style.transform = '';
      }
      target.style.setProperty('--mouse-x', `-1000px`);
      target.style.setProperty('--mouse-y', `-1000px`);
    });
  });

  /* ==========================================================
     4. Magnetic Button Spring Feedback
     Buttons subtly attract toward the cursor when hovering
     ========================================================== */
  if (finePointer.matches && !reduceMotion.matches) {
    document.querySelectorAll('.btn-primary, .nav-cta').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = (e.clientX - cx) * 0.22;
        const dy = (e.clientY - cy) * 0.22;
        btn.style.transform = `translate(${dx}px, ${dy}px) scale(1.02)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* ---------- About text scrub on scroll ---------- */
  const statement = document.querySelector('[data-scrub]');
  if (statement) {
    const words = statement.textContent.trim().split(/\s+/);
    statement.setAttribute('aria-label', words.join(' '));
    statement.innerHTML = words.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
    const spans = [...statement.querySelectorAll('.w')];

    const paint = () => {
      if (reduceMotion.matches) { spans.forEach((s) => (s.style.opacity = 1)); return; }
      const r = statement.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = clamp((vh - r.top) / (r.height * 0.5 + vh * 0.45), 0, 1);
      const lit = p * spans.length * 1.05;
      spans.forEach((s, i) => (s.style.opacity = clamp(lit - i, 0.16, 1)));
    };
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { paint(); ticking = false; });
    }, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  }

  /* ==========================================================
     5. Interactive CC Interest Calculator Widget
     Real-time compound daily calculations with odometer spring
     ========================================================== */
  const calcBal = document.getElementById('calc-bal');
  const calcApr = document.getElementById('calc-apr');
  const calcBalVal = document.getElementById('calc-bal-val');
  const calcAprVal = document.getElementById('calc-apr-val');
  const calcInterest = document.getElementById('calc-interest');
  const calcDaily = document.getElementById('calc-daily');

  if (calcBal && calcApr && calcInterest && calcDaily) {
    let lastTick = 0;
    const updateCalc = () => {
      const bal = +calcBal.value;
      const apr = +calcApr.value;
      const dailyRate = (apr / 100) / 365;
      const dailyCost = bal * dailyRate;
      const totalAccrued = bal * dailyRate * 30; // 30-day period

      calcBalVal.textContent = '$' + bal.toLocaleString('en-US');
      calcAprVal.textContent = apr.toFixed(1) + '%';
      calcDaily.textContent = '$' + dailyCost.toFixed(2);
      calcInterest.textContent = totalAccrued.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      const now = performance.now();
      if (now - lastTick > 70) {
        taptic.click('tick');
        lastTick = now;
      }
    };

    calcBal.addEventListener('input', updateCalc);
    calcApr.addEventListener('input', updateCalc);

    // View tab toggle (Live Simulator vs Screenshot)
    const tabs = document.querySelectorAll('.visual-tab');
    const calcView = document.getElementById('calc-view');
    const shotView = document.getElementById('shot-view');

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.toggle('is-active', t === tab);
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        });
        const isCalc = tab.dataset.view === 'calc';
        calcView?.classList.toggle('is-visible', isCalc);
        shotView?.classList.toggle('is-visible', !isCalc);
        taptic.click('tick');
      });
    });
  }

  /* ==========================================================
     6. Interactive Market Analysis (NVIDIA, Gold, Bitcoin)
     ========================================================== */
  const scrubberArea = document.getElementById('chart-scrubber-area');
  const marketSymbol = document.getElementById('market-symbol');
  const marketPrice = document.getElementById('market-price');
  const marketDelta = document.getElementById('market-delta');
  const candlesGroup = document.getElementById('candles-group');
  const crosshair = document.getElementById('chart-crosshair');
  const tooltip = document.getElementById('chart-tooltip');
  const tipDate = tooltip?.querySelector('.tip-date');
  const tipVal = tooltip?.querySelector('.tip-val');
  const areaPath = document.querySelector('.market-area-fill');
  const linePath = document.querySelector('.market-line-path');
  const assetTabs = document.querySelectorAll('.asset-tab');

  if (scrubberArea && candlesGroup && crosshair && tooltip) {
    const assetDatasets = {
      nvda: {
        symbol: 'NVIDIA · NVDA / USD',
        prevClose: 129.75,
        format: (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        data: [
          { date: 'Nov 08', open: 187.66, high: 188.21, low: 179.46, close: 179.92 },
          { date: 'Nov 09', open: 179.92, high: 183.34, low: 170.88, close: 180.35 },
          { date: 'Nov 10', open: 180.35, high: 183.57, low: 166.21, close: 170.41 },
          { date: 'Nov 11', open: 170.41, high: 178.61, low: 153.71, close: 160.68 },
          { date: 'Nov 12', open: 160.68, high: 168.73, low: 149.22, close: 168.28 },
          { date: 'Nov 13', open: 168.28, high: 171.88, low: 158.69, close: 161.17 },
          { date: 'Nov 14', open: 161.16, high: 163.01, low: 156.13, close: 159.98 },
          { date: 'Nov 15', open: 159.97, high: 166.79, low: 157.65, close: 165.58 },
          { date: 'Nov 16', open: 165.59, high: 166.95, low: 155.19, close: 156.37 },
          { date: 'Nov 17', open: 156.37, high: 164.00, low: 150.48, close: 161.57 },
          { date: 'Nov 18', open: 161.57, high: 163.23, low: 150.12, close: 152.15 },
          { date: 'Nov 19', open: 152.15, high: 158.37, low: 144.27, close: 146.18 },
          { date: 'Nov 20', open: 146.17, high: 146.93, low: 124.95, close: 129.75 },
          { date: 'Latest', open: 129.75, high: 131.12, low: 127.55, close: 130.78 }
        ]
      },
      gold: {
        symbol: 'Gold · XAU / USD',
        minPrice: 3450,
        maxPrice: 4200,
        prevClose: 3685.50,
        format: (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' /oz',
        data: [
          { date: 'Nov 03', open: 3960.5, high: 3981.7, low: 3904.1, close: 3940.4 },
          { date: 'Nov 04', open: 3940.8, high: 4081.2, low: 3928.2, close: 4073.0 },
          { date: 'Nov 05', open: 4075.4, high: 4155.8, low: 4067.0, close: 4113.5 },
          { date: 'Nov 06', open: 4098.5, high: 4116.2, low: 4035.1, close: 4074.9 },
          { date: 'Nov 09', open: 4074.3, high: 4157.7, low: 4062.5, close: 4114.5 },
          { date: 'Nov 10', open: 4149.0, high: 4156.2, low: 4020.8, close: 4030.2 },
          { date: 'Nov 11', open: 4043.7, high: 4074.7, low: 3989.6, close: 4000.5 },
          { date: 'Nov 12', open: 3994.0, high: 4005.9, low: 3856.7, close: 3885.3 },
          { date: 'Nov 13', open: 3883.3, high: 3927.2, low: 3871.1, close: 3886.3 },
          { date: 'Nov 16', open: 3869.7, high: 3904.3, low: 3835.2, close: 3853.0 },
          { date: 'Nov 17', open: 3859.5, high: 3894.0, low: 3839.2, close: 3864.2 },
          { date: 'Nov 18', open: 3855.2, high: 3859.3, low: 3721.8, close: 3741.9 },
          { date: 'Nov 19', open: 3730.3, high: 3759.5, low: 3620.6, close: 3685.5 },
          { date: 'Latest', open: 3633.8, high: 3638.1, low: 3502.9, close: 3515.40 }
        ]
      },
      btc: {
        symbol: 'Bitcoin · BTC / USDT',
        minPrice: 57500,
        maxPrice: 62500,
        format: (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        data: [
          { date: 'Nov 08', open: 58400, high: 59100, low: 58100, close: 58950 },
          { date: 'Nov 09', open: 58950, high: 59600, low: 58700, close: 59300 },
          { date: 'Nov 10', open: 59300, high: 60100, low: 59000, close: 59850 },
          { date: 'Nov 11', open: 59850, high: 60400, low: 59500, close: 59600 },
          { date: 'Nov 12', open: 59600, high: 60800, low: 59400, close: 60500 },
          { date: 'Nov 13', open: 60500, high: 61400, low: 60200, close: 61100 },
          { date: 'Nov 14', open: 61100, high: 61600, low: 60700, close: 60900 },
          { date: 'Nov 15', open: 60900, high: 61300, low: 60100, close: 60600 },
          { date: 'Nov 16', open: 60600, high: 61200, low: 60300, close: 60850 },
          { date: 'Nov 17', open: 60850, high: 61500, low: 60400, close: 61200 },
          { date: 'Nov 18', open: 61200, high: 61800, low: 60900, close: 61450 },
          { date: 'Nov 19', open: 61450, high: 61700, low: 60500, close: 60700 },
          { date: 'Nov 20', open: 60700, high: 61100, low: 59900, close: 60150 },
          { date: 'Live', open: 60150, high: 60650, low: 59800, close: 60264.14 }
        ]
      }
    };

    let activeKey = 'nvda'; // NVIDIA default
    let activePoints = [];
    const W = 320, H = 120;
    const candleWidth = 12;

    const renderChart = (key) => {
      activeKey = key;
      const asset = assetDatasets[key];
      if (!asset) return;

      const data = asset.data;
      // Fit the vertical range to the data (with a little headroom)
      const lo = Math.min(...data.map((d) => d.low));
      const hi = Math.max(...data.map((d) => d.high));
      const padP = (hi - lo) * 0.08 || hi * 0.01;
      const minP = lo - padP;
      const maxP = hi + padP;
      const scaleY = (p) => H - ((p - minP) / (maxP - minP)) * (H - 24) - 12;
      const stepX = W / data.length;

      activePoints = [];
      let svgContent = '';

      data.forEach((d, i) => {
        const cx = i * stepX + stepX / 2;
        const cyClose = scaleY(d.close);
        const cyOpen = scaleY(d.open);
        const cyHigh = scaleY(d.high);
        const cyLow = scaleY(d.low);
        const isUp = d.close >= d.open;
        const color = isUp ? 'var(--accent)' : 'var(--text-3)';
        const bodyTop = Math.min(cyOpen, cyClose);
        const bodyHeight = Math.max(Math.abs(cyClose - cyOpen), 3);

        svgContent += `
          <line x1="${cx.toFixed(1)}" y1="${cyHigh.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${cyLow.toFixed(1)}" stroke="${color}" stroke-width="1.2" opacity="0.6"/>
          <rect class="c-body" data-idx="${i}" x="${(cx - candleWidth / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${candleWidth}" height="${bodyHeight.toFixed(1)}" rx="2" fill="${color}" opacity="${isUp ? 0.9 : 0.6}"/>
        `;
        activePoints.push({ x: cx, y: cyClose, data: d });
      });

      candlesGroup.innerHTML = svgContent;

      let pathD = `M${activePoints[0].x.toFixed(1)},${activePoints[0].y.toFixed(1)}`;
      for (let i = 0; i < activePoints.length - 1; i++) {
        const p0 = activePoints[i - 1] || activePoints[i], p1 = activePoints[i], p2 = activePoints[i + 1], p3 = activePoints[i + 2] || p2;
        const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
        const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
        pathD += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
      }
      linePath?.setAttribute('d', pathD);
      areaPath?.setAttribute('d', `${pathD} L${activePoints[activePoints.length - 1].x.toFixed(1)},${H} L${activePoints[0].x.toFixed(1)},${H} Z`);

      // Update header
      if (marketSymbol) marketSymbol.textContent = asset.symbol;
      const latest = data[data.length - 1];
      marketPrice.textContent = asset.format(latest.close);
      const basePrice = asset.prevClose || data[0].open;
      const delta = ((latest.close - basePrice) / basePrice) * 100;
      const sign = delta >= 0 ? '+' : '';
      marketDelta.textContent = `${sign}${delta.toFixed(2)}%`;
      marketDelta.classList.toggle('is-down', delta < 0);
    };

    // Tab switching
    assetTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        assetTabs.forEach((t) => {
          t.classList.toggle('is-active', t === tab);
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        });
        taptic.click('tick');
        renderChart(tab.dataset.asset);
      });
    });

    const crossV = crosshair.querySelector('.crosshair-v');
    const crossH = crosshair.querySelector('.crosshair-h');
    const crossDot = crosshair.querySelector('.crosshair-dot');
    let currentIdx = -1;

    const onScrub = (e) => {
      if (!activePoints.length) return;
      const rect = scrubberArea.getBoundingClientRect();
      const clientX = e.clientX ?? (e.touches && e.touches[0].clientX);
      if (clientX === undefined) return;
      const relX = clamp(clientX - rect.left, 0, rect.width);
      const svgX = (relX / rect.width) * W;

      let nearest = 0, minDist = Infinity;
      activePoints.forEach((pt, i) => {
        const dist = Math.abs(pt.x - svgX);
        if (dist < minDist) { minDist = dist; nearest = i; }
      });

      const pt = activePoints[nearest];
      crossV.setAttribute('x1', pt.x); crossV.setAttribute('x2', pt.x);
      crossH.setAttribute('y1', pt.y); crossH.setAttribute('y2', pt.y);
      crossDot.setAttribute('cx', pt.x); crossDot.setAttribute('cy', pt.y);
      crosshair.style.opacity = '1';

      tooltip.classList.add('is-visible');
      const tooltipX = (pt.x / W) * 100;
      tooltip.style.left = `${tooltipX}%`;
      tipDate.textContent = pt.data.date;
      const asset = assetDatasets[activeKey];
      tipVal.textContent = asset.format(pt.data.close);

      if (nearest !== currentIdx) {
        currentIdx = nearest;
        taptic.click('tick');
        marketPrice.textContent = asset.format(pt.data.close);
        const delta = ((pt.data.close - asset.data[0].open) / asset.data[0].open) * 100;
        const sign = delta >= 0 ? '+' : '';
        marketDelta.textContent = `${sign}${delta.toFixed(2)}%`;
        marketDelta.classList.toggle('is-down', delta < 0);
      }
    };

    scrubberArea.addEventListener('pointermove', onScrub);
    scrubberArea.addEventListener('pointerdown', onScrub);
    scrubberArea.addEventListener('pointerleave', () => {
      crosshair.style.opacity = '0';
      tooltip.classList.remove('is-visible');
      const asset = assetDatasets[activeKey];
      const latest = asset.data[asset.data.length - 1];
      marketPrice.textContent = asset.format(latest.close);
      const basePrice = asset.prevClose || asset.data[0].open;
      const delta = ((latest.close - basePrice) / basePrice) * 100;
      marketDelta.textContent = (delta >= 0 ? '+' : '') + delta.toFixed(2) + '%';
      marketDelta.classList.toggle('is-down', delta < 0);
      currentIdx = -1;
    });

    // Replace each sample with the real last 14 daily candles from Binance (no API key needed).
    // Binance quotes in USDT (pegged ~1:1 to USD), so prices are shown as USD.
    // NVIDIA and Gold come from Binance's stock and gold contracts (NVDAUSDT, XAUUSDT).
    // If a request fails (offline, blocked), that asset's sample data stays in place.
    const liveSources = {
      nvda:  { url: 'https://fapi.binance.com/fapi/v1/klines?symbol=NVDAUSDT&interval=1d&limit=14', symbol: 'NVIDIA · NVDA / USD' },
      gold:  { url: 'https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=1d&limit=14', symbol: 'Gold · XAU / USD' },
      btc:   { url: 'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=14',   symbol: 'Bitcoin · BTC / USDT' },
    };
    const loadLive = async (key) => {
      const src = liveSources[key];
      try {
        const res = await fetch(src.url);
        if (!res.ok) return;
        const rows = await res.json();
        if (!Array.isArray(rows) || rows.length < 2) return;
        const fmtDate = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
        const data = rows.map((r, i) => ({
          date: i === rows.length - 1 ? 'Live' : fmtDate(r[0]),
          open: +r[1], high: +r[2], low: +r[3], close: +r[4],
        }));
        if (data.some((d) => [d.open, d.high, d.low, d.close].some(isNaN))) return;
        const asset = assetDatasets[key];
        asset.data = data;
        asset.prevClose = data[data.length - 2].close;
        asset.symbol = src.symbol;
        if (activeKey === key && currentIdx === -1) renderChart(key);
      } catch (err) {}
    };

    // Render NVIDIA by default, and fetch live data for every asset in the background
    renderChart('nvda');
    Object.keys(liveSources).forEach(loadLive);
  }

  /* ==========================================================
     7. Work Carousel: Unified Gestures, Spring Physics & Taptic Snaps
     ========================================================== */
  const car = document.querySelector('.carousel');
  if (car) {
    const cards = [...car.children];
    const prevBtn = document.querySelector('.round-btn[data-dir="-1"]');
    const nextBtn = document.querySelector('.round-btn[data-dir="1"]');

    const maxScroll = () => car.scrollWidth - car.clientWidth;
    const snapPoints = () => {
      const pad = parseFloat(getComputedStyle(car).scrollPaddingLeft) || 0;
      const base = car.getBoundingClientRect().left - car.scrollLeft;
      return cards.map((c) => clamp(c.getBoundingClientRect().left - base - pad, 0, maxScroll()));
    };
    const nearest = (x) => snapPoints().reduce((best, p) => (Math.abs(p - x) < Math.abs(best - x) ? p : best), 0);

    // Apple's exponential momentum projection
    const project = (v, rate = 0.998) => (v / 1000) * rate / (1 - rate);

    // Progressive resistance rubber-banding
    const rubberband = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));

    let raf = 0;
    let lastSnapIdx = -1;
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      car.classList.remove('is-animating');
      car.style.scrollSnapType = '';
    };

    const notifySnap = (target) => {
      const pts = snapPoints();
      const idx = pts.findIndex((p) => Math.abs(p - target) < 10);
      if (idx !== -1 && idx !== lastSnapIdx) {
        lastSnapIdx = idx;
        taptic.click('snap');
      }
    };

    const springTo = (target, velocity = 0, { damping = 1, response = 0.4 } = {}) => {
      stop();
      if (reduceMotion.matches) {
        car.scrollLeft = target;
        car.style.transform = '';
        updateButtons();
        notifySnap(target);
        return;
      }
      car.classList.add('is-animating');
      car.style.scrollSnapType = 'none';

      const k = Math.pow((2 * Math.PI) / response, 2);
      const c = (4 * Math.PI * damping) / response;
      let x = car.scrollLeft + currentOffset();
      let v = velocity;
      let last = performance.now();

      const frame = (now) => {
        let dt = Math.min((now - last) / 1000, 1 / 30);
        last = now;
        const steps = 4, h = dt / steps;
        for (let i = 0; i < steps; i++) {
          const a = -k * (x - target) - c * v;
          v += a * h;
          x += v * h;
        }
        applyPosition(x);
        if (Math.abs(x - target) < 0.4 && Math.abs(v) < 8) {
          applyPosition(target);
          stop();
          updateButtons();
          notifySnap(target);
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };

    let offset = 0;
    const currentOffset = () => offset;
    const applyPosition = (x) => {
      const max = maxScroll();
      const inside = clamp(x, 0, max);
      const over = x - inside;
      car.scrollLeft = inside;
      offset = over;
      car.style.transform = over ? `translateX(${-over}px)` : '';
    };

    // Unified pointer tracking for mice
    let dragging = false, moved = false, startX = 0, startPos = 0, history = [];
    car.addEventListener('pointerdown', (e) => {
      if (e.target.closest('input, button, a')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stop();
      dragging = true; moved = false;
      startX = e.clientX;
      startPos = car.scrollLeft + offset;
      history = [{ x: e.clientX, t: e.timeStamp }];
    });

    car.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (!moved) {
        if (Math.abs(dx) < 6) return;
        moved = true;
        car.setPointerCapture(e.pointerId);
        car.classList.add('is-dragging');
      }
      let x = startPos - dx;
      const max = maxScroll();
      if (x < 0) x = rubberband(x, car.clientWidth);
      else if (x > max) x = max + rubberband(x - max, car.clientWidth);
      applyPosition(x);
      history.push({ x: e.clientX, t: e.timeStamp });
      while (history.length > 2 && e.timeStamp - history[0].t > 100) history.shift();
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (!moved) return;
      car.classList.remove('is-dragging');
      const first = history[0], last = history[history.length - 1];
      const dt = Math.max(last.t - first.t, 1);
      const pointerV = ((last.x - first.x) / dt) * 1000;
      const v = -pointerV;
      const pos = car.scrollLeft + offset;
      const target = nearest(pos + project(v));
      const flicked = Math.abs(v) > 400;
      springTo(target, v, { damping: flicked ? 0.85 : 1, response: 0.4 });
    };

    car.addEventListener('pointerup', endDrag);
    car.addEventListener('pointercancel', endDrag);
    car.addEventListener('click', (e) => {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);

    car.addEventListener('wheel', () => { if (raf) stop(); }, { passive: true });
    car.addEventListener('touchstart', () => { if (raf) stop(); }, { passive: true });

    const go = (dir) => {
      const pts = snapPoints();
      const pos = car.scrollLeft;
      let i = pts.findIndex((p) => p > pos + 4);
      if (dir < 0) {
        i = [...pts].reverse().findIndex((p) => p < pos - 4);
        i = i === -1 ? 0 : pts.length - 1 - i;
      } else {
        i = i === -1 ? pts.length - 1 : i;
      }
      taptic.click('tick');
      springTo(pts[i], 0);
    };

    prevBtn?.addEventListener('click', () => go(-1));
    nextBtn?.addEventListener('click', () => go(1));
    car.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });

    const updateButtons = () => {
      if (!prevBtn || !nextBtn) return;
      prevBtn.disabled = car.scrollLeft <= 2;
      nextBtn.disabled = car.scrollLeft >= maxScroll() - 2;
    };
    car.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons);
    updateButtons();
  }
})();
