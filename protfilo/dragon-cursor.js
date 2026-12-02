/**
 * Premium Interactive Fantasy Dragon Cursor (Vanilla JS / Browser Ready)
 * Features:
 * - Articulated Canvas 2D dragon with flapping membrane wings, expressive blinking eyes,
 *   curved horns, and physics-driven 12-segment flexible tail.
 * - Spring-damped flight physics, turn banking, speed-reactive wingbeats, and gentle idle hover.
 * - Automatic 3-theme adaptation: 'dark' | 'light' | 'default'
 * - Interactive reactions for buttons, links, images, cards, clicks, and fast movement.
 */
(function (global) {
  'use strict';

  const THEMES = {
    dark: {
      bodyPrimary: '#1e1b4b',
      bodySecondary: '#3b82f6',
      bodyHighlight: '#22d3ee',
      wingMembraneStart: 'rgba(56, 189, 248, 0.55)',
      wingMembraneEnd: 'rgba(168, 85, 247, 0.28)',
      wingBone: '#67e8f9',
      hornColor: '#a855f7',
      hornTip: '#22d3ee',
      eyeColor: '#e0f2fe',
      eyeGlow: 'rgba(34, 211, 238, 0.95)',
      spineColor: '#38bdf8',
      trailColor: 'rgba(34, 211, 238, 0.55)',
      trailSecondary: 'rgba(168, 85, 247, 0.35)',
      particleColors: ['#22d3ee', '#38bdf8', '#a855f7', '#e0f2fe'],
      glowBlur: 14,
      shadowColor: 'rgba(34, 211, 238, 0.45)',
      shadowAlpha: 0.5,
    },
    light: {
      bodyPrimary: '#1e1b4b',
      bodySecondary: '#312e81',
      bodyHighlight: '#0d9488',
      wingMembraneStart: 'rgba(49, 46, 129, 0.72)',
      wingMembraneEnd: 'rgba(13, 148, 136, 0.35)',
      wingBone: '#0f172a',
      hornColor: '#4338ca',
      hornTip: '#0d9488',
      eyeColor: '#2dd4bf',
      eyeGlow: 'rgba(13, 148, 136, 0.45)',
      spineColor: '#4f46e5',
      trailColor: 'rgba(49, 46, 129, 0.28)',
      trailSecondary: 'rgba(13, 148, 136, 0.22)',
      particleColors: ['#312e81', '#0d9488', '#6d28d9', '#0284c7'],
      glowBlur: 4,
      shadowColor: 'rgba(15, 23, 42, 0.22)',
      shadowAlpha: 0.25,
    },
    default: {
      bodyPrimary: '#134e4a',
      bodySecondary: '#2563eb',
      bodyHighlight: '#14b8a6',
      wingMembraneStart: 'rgba(20, 184, 166, 0.62)',
      wingMembraneEnd: 'rgba(139, 92, 246, 0.36)',
      wingBone: '#5eead4',
      hornColor: '#d97706',
      hornTip: '#fbbf24',
      eyeColor: '#fef08a',
      eyeGlow: 'rgba(245, 158, 11, 0.75)',
      spineColor: '#f59e0b',
      trailColor: 'rgba(20, 184, 166, 0.45)',
      trailSecondary: 'rgba(245, 158, 11, 0.32)',
      particleColors: ['#14b8a6', '#38bdf8', '#8b5cf6', '#fbbf24'],
      glowBlur: 10,
      shadowColor: 'rgba(15, 23, 42, 0.28)',
      shadowAlpha: 0.35,
    },
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  function lerpAngle(a, b, t) {
    return a + normalizeAngle(b - a) * t;
  }

  class DragonCursor {
    /**
     * @param {Object} options
     * @param {'dark'|'light'|'default'|null} [options.theme] - Optional explicit theme override
     * @param {() => 'dark'|'light'|'default'} [options.detectTheme] - Custom theme detector callback
     * @param {boolean} [options.hideNativeCursor=false] - Keep false for best click precision
     * @param {number} [options.scale=1] - Overall size multiplier
     * @param {number} [options.maxParticles=55] - Cap active particles for 60fps performance
     */
    constructor(options = {}) {
      this.options = {
        theme: null,
        detectTheme: null,
        hideNativeCursor: false,
        scale: 1,
        maxParticles: 55,
        buttonSelector: 'button, [role="button"], input[type="submit"], input[type="button"], .btn',
        linkSelector: 'a[href]',
        imageSelector: 'img, picture, video, [data-dragon-look]',
        cardSelector: '.card, [data-card], article, [role="article"], .project-card',
        ...options,
      };

      this.destroyed = false;
      this.initialized = false;
      this.rafId = null;
      this.canvas = null;
      this.ctx = null;
      this.observer = null;
      this.mediaQueryMotion = null;
      this.mediaQueryCoarse = null;

      // Viewport state
      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      // Theme state
      this.currentThemeName = 'default';
      this.palette = THEMES.default;

      // Pointer & flight physics
      this.hasMoved = false;
      this.mouseX = -200;
      this.mouseY = -200;
      this.lastMouseMoveTime = 0;

      this.pos = { x: -200, y: -200 };
      this.vel = { x: 0, y: 0 };
      this.heading = 0;
      this.angularVel = 0;
      this.bank = 0;
      this.headTurn = 0;
      this.headTilt = 0;

      // Animation timers
      this.time = 0;
      this.lastFrameTime = 0;
      this.wingPhase = 0;
      this.flapSpeed = 7.5;
      this.blinkTimer = 3.5;
      this.blinkScale = 1;
      this.idleBlend = 0;
      this.excitedBoost = 0;

      // Hover interaction states
      this.hoverState = {
        button: false,
        link: false,
        imageEl: null,
        cardEl: null,
      };

      // Tail chain (12 segments)
      this.tailCount = 12;
      this.tailPoints = [];
      for (let i = 0; i < this.tailCount; i++) {
        this.tailPoints.push({ x: -200, y: -200 });
      }

      // Trail & Particles
      this.trail = [];
      this.maxTrail = 18;
      this.particles = [];
      this.particleEmitAccumulator = 0;

      // Bound handlers
      this._onPointerMove = this._onPointerMove.bind(this);
      this._onPointerDown = this._onPointerDown.bind(this);
      this._onMouseOver = this._onMouseOver.bind(this);
      this._onMouseOut = this._onMouseOut.bind(this);
      this._onMouseLeaveDoc = this._onMouseLeaveDoc.bind(this);
      this._onResize = this._onResize.bind(this);
      this._onVisibilityChange = this._onVisibilityChange.bind(this);
      this._onEnvironmentChange = this._onEnvironmentChange.bind(this);
      this._onDomReady = this._onDomReady.bind(this);
      this._tick = this._tick.bind(this);

      if (typeof document !== 'undefined' && document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', this._onDomReady, { once: true });
      } else {
        this.init();
      }
    }

    static isUnsupportedEnvironment() {
      if (typeof window === 'undefined' || typeof document === 'undefined') return true;
      const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const coarseOnly =
        (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) ||
        (window.matchMedia &&
          window.matchMedia('(pointer: coarse)').matches &&
          !(window.matchMedia && window.matchMedia('(any-pointer: fine)').matches));
      return Boolean(reducedMotion || coarseOnly);
    }

    _onDomReady() {
      this.init();
    }

    init() {
      try {
        if (this.destroyed || this.initialized || DragonCursor.isUnsupportedEnvironment()) return;
        if (!document.body) return;

        const canvas = document.createElement('canvas');
        canvas.className = 'dragon-cursor-canvas';
        canvas.setAttribute('aria-hidden', 'true');

        const ctx = canvas.getContext('2d', { alpha: true });
        if (!ctx) return; // Fallback gracefully to normal cursor

        this.canvas = canvas;
        this.ctx = ctx;

        document.body.appendChild(canvas);

        if (this.options.hideNativeCursor) {
          document.documentElement.classList.add('dragon-cursor-hide-native');
        }

        this._onResize();
        this.refreshTheme();
        this._bindEvents();

        this.initialized = true;
        this.lastFrameTime = performance.now();
        this.rafId = requestAnimationFrame(this._tick);
      } catch (err) {
        // Fail-safe fallback: clean up and keep standard cursor functional
        this.destroy();
      }
    }

    _bindEvents() {
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
      window.addEventListener('pointerdown', this._onPointerDown, { passive: true });
      document.addEventListener('mouseover', this._onMouseOver, { passive: true });
      document.addEventListener('mouseout', this._onMouseOut, { passive: true });
      document.addEventListener('mouseleave', this._onMouseLeaveDoc, { passive: true });
      window.addEventListener('resize', this._onResize, { passive: true });
      document.addEventListener('visibilitychange', this._onVisibilityChange);

      // Watch theme attribute/class changes on <html> and <body>
      if (typeof MutationObserver !== 'undefined') {
        this.observer = new MutationObserver(() => this.refreshTheme());
        const config = {
          attributes: true,
          attributeFilter: ['class', 'data-theme', 'data-mode', 'data-color-scheme', 'style'],
        };
        this.observer.observe(document.documentElement, config);
        if (document.body) {
          this.observer.observe(document.body, config);
        }
      }

      // Watch OS color scheme & accessibility toggles
      if (window.matchMedia) {
        this.mediaQueryMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.mediaQueryCoarse = window.matchMedia('(hover: none) and (pointer: coarse)');
        if (this.mediaQueryMotion.addEventListener) {
          this.mediaQueryMotion.addEventListener('change', this._onEnvironmentChange);
        }
        if (this.mediaQueryCoarse.addEventListener) {
          this.mediaQueryCoarse.addEventListener('change', this._onEnvironmentChange);
        }
      }

      window.addEventListener('themechange', this._onEnvironmentChange);
      window.addEventListener('storage', this._onEnvironmentChange);
    }

    _onEnvironmentChange() {
      if (DragonCursor.isUnsupportedEnvironment()) {
        this.destroy();
        return;
      }
      this.refreshTheme();
    }

    /**
     * Automatically detects Dark, Light, or Default theme from the existing website.
     */
    detectActiveTheme() {
      if (this.options.theme && THEMES[this.options.theme]) {
        return this.options.theme;
      }
      if (typeof this.options.detectTheme === 'function') {
        const custom = this.options.detectTheme();
        if (custom && THEMES[custom]) return custom;
      }

      const root = document.documentElement;
      const body = document.body;
      const targets = [root, body].filter(Boolean);

      // 1. Check common theme attributes
      const attrNames = ['data-theme', 'data-mode', 'data-color-scheme', 'data-appearance'];
      for (const el of targets) {
        for (const attr of attrNames) {
          const val = (el.getAttribute(attr) || '').toLowerCase().trim();
          if (!val) continue;
          if (val.includes('dark')) return 'dark';
          if (val.includes('light')) return 'light';
          if (val.includes('default')) return 'default';
        }
      }

      // 2. Check common class names
      for (const el of targets) {
        const cls = el.classList;
        if (
          cls.contains('dark') ||
          cls.contains('dark-mode') ||
          cls.contains('theme-dark') ||
          cls.contains('mode-dark')
        ) {
          return 'dark';
        }
        if (
          cls.contains('light') ||
          cls.contains('light-mode') ||
          cls.contains('theme-light') ||
          cls.contains('mode-light')
        ) {
          return 'light';
        }
        if (
          cls.contains('default') ||
          cls.contains('default-mode') ||
          cls.contains('theme-default') ||
          cls.contains('mode-default')
        ) {
          return 'default';
        }
      }

      // 3. Fallback: inspect body background luminance if explicitly styled
      if (body) {
        const bg = getComputedStyle(body).backgroundColor;
        const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (match) {
          const r = Number(match[1]);
          const g = Number(match[2]);
          const b = Number(match[3]);
          const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
            if (luminance < 0.22) return 'dark';
            if (luminance > 0.85) return 'light';
          }
        }
      }

      return 'default';
    }

    refreshTheme() {
      const detected = this.detectActiveTheme();
      if (detected !== this.currentThemeName || !this.palette) {
        this.currentThemeName = THEMES[detected] ? detected : 'default';
        this.palette = THEMES[this.currentThemeName];
      }
    }

    /**
     * Public method if you want to sync manually from your existing JS theme switcher.
     * @param {'dark'|'light'|'default'} themeName
     */
    setTheme(themeName) {
      this.options.theme = THEMES[themeName] ? themeName : null;
      this.refreshTheme();
    }

    _onResize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      if (this.canvas) {
        this.canvas.width = Math.floor(this.width * this.dpr);
        this.canvas.height = Math.floor(this.height * this.dpr);
      }
    }

    _onVisibilityChange() {
      if (document.hidden) {
        if (this.rafId) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      } else if (!this.destroyed && this.initialized && !this.rafId) {
        this.lastFrameTime = performance.now();
        this.rafId = requestAnimationFrame(this._tick);
      }
    }

    _onPointerMove(e) {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.lastMouseMoveTime = performance.now();

      if (!this.hasMoved) {
        this.hasMoved = true;
        this.pos.x = this.mouseX - 24;
        this.pos.y = this.mouseY + 18;
        for (let i = 0; i < this.tailCount; i++) {
          this.tailPoints[i].x = this.pos.x - i * 4;
          this.tailPoints[i].y = this.pos.y;
        }
        if (this.canvas) this.canvas.classList.add('is-active');
      }
    }

    _onMouseLeaveDoc() {
      if (this.canvas) this.canvas.classList.remove('is-active');
    }

    _onMouseOver(e) {
      if (this.hasMoved && this.canvas) this.canvas.classList.add('is-active');
      const target = e.target;
      if (!(target instanceof Element)) return;

      const isButton = Boolean(target.closest(this.options.buttonSelector));
      if (isButton && !this.hoverState.button) {
        this.excitedBoost = 1;
      }
      this.hoverState.button = isButton;

      this.hoverState.link = Boolean(target.closest(this.options.linkSelector));
      this.hoverState.imageEl = target.closest(this.options.imageSelector);

      const cardEl = target.closest(this.options.cardSelector);
      if (cardEl && cardEl !== this.hoverState.cardEl) {
        this._emitBurst(this.pos.x, this.pos.y, 5, 1.3);
      }
      this.hoverState.cardEl = cardEl;
    }

    _onMouseOut(e) {
      const related = e.relatedTarget;
      if (related instanceof Element) {
        this.hoverState.button = Boolean(related.closest(this.options.buttonSelector));
        this.hoverState.link = Boolean(related.closest(this.options.linkSelector));
        this.hoverState.imageEl = related.closest(this.options.imageSelector);
        this.hoverState.cardEl = related.closest(this.options.cardSelector);
      } else {
        this.hoverState.button = false;
        this.hoverState.link = false;
        this.hoverState.imageEl = null;
        this.hoverState.cardEl = null;
      }
    }

    _onPointerDown(e) {
      if (!this.hasMoved) return;
      this._emitBurst(e.clientX, e.clientY, 12, 2.4);
      this.excitedBoost = Math.max(this.excitedBoost, 0.7);
    }

    _spawnParticle(p) {
      if (this.particles.length >= this.options.maxParticles) {
        this.particles.shift();
      }
      this.particles.push(p);
    }

    _emitBurst(x, y, count, speedScale) {
      const colors = this.palette.particleColors;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = (0.7 + Math.random() * 1.4) * speedScale;
        this._spawnParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          size: 1.6 + Math.random() * 2.2,
          color: colors[i % colors.length],
          sparkle: i % 2 === 0,
        });
      }
    }

    _updatePhysics(dt) {
      this.time += dt;
      const now = performance.now();
      const idleTime = (now - this.lastMouseMoveTime) / 1000;
      const isIdle = idleTime > 0.38;
      this.idleBlend = lerp(this.idleBlend, isIdle ? 1 : 0, Math.min(1, dt * 4));
      this.excitedBoost = Math.max(0, this.excitedBoost - dt * 1.6);

      // Gentle hover offset when idle so dragon floats gracefully near the cursor
      const hoverOffsetX = Math.cos(this.time * 1.4) * 10 * this.idleBlend - 14;
      const hoverOffsetY = Math.sin(this.time * 2.2) * 7 * this.idleBlend + 12;

      const targetX = this.mouseX + hoverOffsetX;
      const targetY = this.mouseY + hoverOffsetY;

      // Smooth spring-damped flight movement
      const stiffness = 115;
      const damping = 15.5;
      const ax = (targetX - this.pos.x) * stiffness;
      const ay = (targetY - this.pos.y) * stiffness;

      this.vel.x = (this.vel.x + ax * dt) * Math.exp(-damping * dt);
      this.vel.y = (this.vel.y + ay * dt) * Math.exp(-damping * dt);

      this.pos.x += this.vel.x * dt;
      this.pos.y += this.vel.y * dt;

      const speed = Math.hypot(this.vel.x, this.vel.y);
      const normalizedSpeed = clamp(speed / 700, 0, 1);

      // Turn dragon toward flight direction
      let desiredHeading = this.heading;
      if (speed > 28) {
        desiredHeading = Math.atan2(this.vel.y, this.vel.x);
      } else {
        const dx = this.mouseX - this.pos.x;
        const dy = this.mouseY - this.pos.y;
        if (Math.hypot(dx, dy) > 8) {
          desiredHeading = Math.atan2(dy, dx);
        }
      }

      const prevHeading = this.heading;
      const turnRate = clamp(6 + normalizedSpeed * 10, 6, 16);
      this.heading = lerpAngle(this.heading, desiredHeading, Math.min(1, dt * turnRate));
      const deltaHeading = normalizeAngle(this.heading - prevHeading);
      this.angularVel = lerp(this.angularVel, deltaHeading / Math.max(dt, 0.001), Math.min(1, dt * 10));
      this.bank = clamp(this.angularVel * 0.055, -0.35, 0.35);

      // Special interaction: look toward hovered image, or subtle head movement on links
      let targetHeadTurn = 0;
      let targetHeadTilt = 0;
      if (this.hoverState.imageEl && document.contains(this.hoverState.imageEl)) {
        const rect = this.hoverState.imageEl.getBoundingClientRect();
        const imgCx = rect.left + rect.width * 0.5;
        const imgCy = rect.top + rect.height * 0.5;
        const lookAngle = Math.atan2(imgCy - this.pos.y, imgCx - this.pos.x);
        targetHeadTurn = clamp(normalizeAngle(lookAngle - this.heading), -0.55, 0.55);
      } else if (this.hoverState.link) {
        targetHeadTurn = Math.sin(this.time * 5.5) * 0.16;
        targetHeadTilt = Math.cos(this.time * 5.5) * 0.08;
      }
      this.headTurn = lerp(this.headTurn, targetHeadTurn, Math.min(1, dt * 8));
      this.headTilt = lerp(this.headTilt, targetHeadTilt, Math.min(1, dt * 8));

      // Wingbeat frequency adapts to flight speed & button hover excitement
      const targetFlapSpeed =
        7.2 +
        normalizedSpeed * 11.5 +
        (this.hoverState.button ? 6.5 : 0) +
        this.excitedBoost * 4;
      this.flapSpeed = lerp(this.flapSpeed, targetFlapSpeed, Math.min(1, dt * 7));
      this.wingPhase += dt * this.flapSpeed;

      // Natural occasional eye blink
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 3.2 + Math.random() * 3.5;
      }
      if (this.blinkTimer < 0.14) {
        this.blinkScale = Math.abs(Math.cos((this.blinkTimer / 0.14) * Math.PI));
      } else {
        this.blinkScale = 1;
      }

      // Update flexible tail chain in world space
      const scale = this._getEffectiveScale();
      const tailAnchorX = this.pos.x - Math.cos(this.heading) * 10 * scale;
      const tailAnchorY = this.pos.y - Math.sin(this.heading) * 10 * scale;
      this.tailPoints[0].x = tailAnchorX;
      this.tailPoints[0].y = tailAnchorY;

      const segLength = 4.6 * scale;
      const waveFreq = 5.5 + normalizedSpeed * 6;
      for (let i = 1; i < this.tailCount; i++) {
        const prev = this.tailPoints[i - 1];
        const curr = this.tailPoints[i];
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const angle = Math.atan2(dy, dx);

        const sway =
          Math.sin(this.time * waveFreq - i * 0.52) * (0.28 + 0.55 * (i / this.tailCount)) * scale;
        const perpX = -Math.sin(angle) * sway;
        const perpY = Math.cos(angle) * sway;

        curr.x = prev.x + (dx / dist) * segLength + perpX * dt * 14;
        curr.y = prev.y + (dy / dist) * segLength + perpY * dt * 14;

        const cdx = curr.x - prev.x;
        const cdy = curr.y - prev.y;
        const cdist = Math.hypot(cdx, cdy) || 0.001;
        curr.x = prev.x + (cdx / cdist) * segLength;
        curr.y = prev.y + (cdy / cdist) * segLength;
      }

      // Update glowing movement trail
      this.trail.unshift({
        x: this.pos.x - Math.cos(this.heading) * 4 * scale,
        y: this.pos.y - Math.sin(this.heading) * 4 * scale,
        alpha: clamp(0.18 + normalizedSpeed * 0.82, 0.15, 1),
      });
      if (this.trail.length > this.maxTrail) {
        this.trail.pop();
      }

      // Emit ambient magical particles & fast-flight stardust
      const emitRate =
        (this.hoverState.cardEl ? 16 : 5) + normalizedSpeed * 22 + (this.hoverState.button ? 10 : 0);
      this.particleEmitAccumulator += dt * emitRate;
      while (this.particleEmitAccumulator >= 1) {
        this.particleEmitAccumulator -= 1;
        const colors = this.palette.particleColors;
        const spread = 14 * scale;
        const tailEnd = this.tailPoints[Math.floor(this.tailCount * 0.55)];
        this._spawnParticle({
          x: tailEnd.x + (Math.random() - 0.5) * spread,
          y: tailEnd.y + (Math.random() - 0.5) * spread,
          vx: -this.vel.x * 0.04 + (Math.random() - 0.5) * 18,
          vy: -this.vel.y * 0.04 + (Math.random() - 0.5) * 18 - 6,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
          size: (1.1 + Math.random() * 1.5) * scale,
          color: colors[Math.floor(Math.random() * colors.length)],
          sparkle: Math.random() > 0.65,
        });
      }

      // Update existing particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
      }
    }

    _getEffectiveScale() {
      const responsive = this.width < 1024 ? 0.88 : 1;
      return this.options.scale * responsive;
    }

    _drawTrail(ctx) {
      if (this.trail.length < 3) return;
      const p = this.palette;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 1; i < this.trail.length; i++) {
        const prev = this.trail[i - 1];
        const curr = this.trail[i];
        const progress = 1 - i / this.trail.length;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.strokeStyle = i % 2 === 0 ? p.trailColor : p.trailSecondary;
        ctx.globalAlpha = progress * curr.alpha * 0.55;
        ctx.lineWidth = Math.max(0.6, progress * 4.2 * this._getEffectiveScale());
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawParticles(ctx) {
      if (this.particles.length === 0) return;
      ctx.save();
      for (const pt of this.particles) {
        const t = pt.life / pt.maxLife;
        const alpha = (1 - t) * (t < 0.15 ? t / 0.15 : 1);
        ctx.globalAlpha = clamp(alpha * 0.85, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = this.palette.glowBlur * 0.6;

        if (pt.sparkle) {
          const r = pt.size * 1.45 * (1 - t * 0.35);
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y - r);
          ctx.lineTo(pt.x + r * 0.32, pt.y - r * 0.32);
          ctx.lineTo(pt.x + r, pt.y);
          ctx.lineTo(pt.x + r * 0.32, pt.y + r * 0.32);
          ctx.lineTo(pt.x, pt.y + r);
          ctx.lineTo(pt.x - r * 0.32, pt.y + r * 0.32);
          ctx.lineTo(pt.x - r, pt.y);
          ctx.lineTo(pt.x - r * 0.32, pt.y - r * 0.32);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (1 - t * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawTail(ctx, scale) {
      const pts = this.tailPoints;
      const leftSide = [];
      const rightSide = [];

      for (let i = 0; i < pts.length; i++) {
        const curr = pts[i];
        const next = pts[Math.min(i + 1, pts.length - 1)];
        const prev = pts[Math.max(i - 1, 0)];
        const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
        const t = i / (pts.length - 1);
        const halfWidth = lerp(4.2, 0.7, Math.pow(t, 0.75)) * scale;

        leftSide.push({
          x: curr.x - Math.sin(angle) * halfWidth,
          y: curr.y + Math.cos(angle) * halfWidth,
        });
        rightSide.push({
          x: curr.x + Math.sin(angle) * halfWidth,
          y: curr.y - Math.cos(angle) * halfWidth,
        });
      }

      ctx.save();
      const grad = ctx.createLinearGradient(
        pts[0].x,
        pts[0].y,
        pts[pts.length - 1].x,
        pts[pts.length - 1].y
      );
      grad.addColorStop(0, this.palette.bodyPrimary);
      grad.addColorStop(0.6, this.palette.bodySecondary);
      grad.addColorStop(1, this.palette.bodyHighlight);

      ctx.fillStyle = grad;
      ctx.shadowColor = this.palette.shadowColor;
      ctx.shadowBlur = this.palette.glowBlur * 0.5;

      ctx.beginPath();
      ctx.moveTo(leftSide[0].x, leftSide[0].y);
      for (let i = 1; i < leftSide.length; i++) {
        ctx.lineTo(leftSide[i].x, leftSide[i].y);
      }
      for (let i = rightSide.length - 1; i >= 0; i--) {
        ctx.lineTo(rightSide[i].x, rightSide[i].y);
      }
      ctx.closePath();
      ctx.fill();

      // Tail tip diamond spade
      const tip = pts[pts.length - 1];
      const preTip = pts[pts.length - 2];
      const tipAngle = Math.atan2(tip.y - preTip.y, tip.x - preTip.x);
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(tipAngle);
      ctx.fillStyle = this.palette.bodyHighlight;
      ctx.beginPath();
      ctx.moveTo(5.5 * scale, 0);
      ctx.quadraticCurveTo(0, -3.5 * scale, -2.5 * scale, 0);
      ctx.quadraticCurveTo(0, 3.5 * scale, 5.5 * scale, 0);
      ctx.fill();
      ctx.restore();

      // Subtle dorsal ridge dots along the tail
      ctx.fillStyle = this.palette.spineColor;
      for (let i = 1; i < pts.length - 2; i += 2) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, (1.15 - i * 0.05) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawWing(ctx, side, flapValue, bank) {
      const p = this.palette;
      const bankModifier = side === -1 ? 1 + bank * 0.45 : 1 - bank * 0.45;
      const spanScale = (0.72 + 0.28 * Math.cos(this.wingPhase)) * bankModifier;
      const sweep = flapValue * 3.8;

      const shoulderX = -1;
      const shoulderY = side * 3.5;

      const wristX = 4 - sweep * 0.6;
      const wristY = side * (12 * spanScale);

      const tipX = -7 - sweep * 1.1;
      const tipY = side * (27 * spanScale);

      const finger2X = -11 - sweep * 0.7;
      const finger2Y = side * (19 * spanScale);

      const finger1X = -12 - sweep * 0.4;
      const finger1Y = side * (10.5 * spanScale);

      const rootAttachX = -8;
      const rootAttachY = side * 2.5;

      ctx.save();

      const memGrad = ctx.createLinearGradient(shoulderX, shoulderY, tipX, tipY);
      memGrad.addColorStop(0, p.wingMembraneStart);
      memGrad.addColorStop(1, p.wingMembraneEnd);

      ctx.fillStyle = memGrad;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.quadraticCurveTo(wristX + 2, wristY * 0.55, wristX, wristY);
      ctx.quadraticCurveTo((wristX + tipX) * 0.55, tipY * 0.9, tipX, tipY);
      ctx.quadraticCurveTo((tipX + finger2X) * 0.5 + 2, (tipY + finger2Y) * 0.5, finger2X, finger2Y);
      ctx.quadraticCurveTo(
        (finger2X + finger1X) * 0.5 + 2.5,
        (finger2Y + finger1Y) * 0.5,
        finger1X,
        finger1Y
      );
      ctx.quadraticCurveTo((finger1X + rootAttachX) * 0.5 + 2, rootAttachY * 2, rootAttachX, rootAttachY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = p.wingBone;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(wristX, wristY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.lineWidth = 0.8;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(wristX, wristY);
      ctx.lineTo(finger2X, finger2Y);
      ctx.moveTo(wristX, wristY);
      ctx.lineTo(finger1X, finger1Y);
      ctx.stroke();

      ctx.restore();
    }

    _drawDragonBodyAndHead(ctx, scale) {
      const p = this.palette;
      const flap = Math.sin(this.wingPhase);
      const bobOffset = -flap * 1.3;

      ctx.save();
      ctx.translate(this.pos.x, this.pos.y + bobOffset);
      ctx.rotate(this.heading);
      ctx.scale(scale, scale);

      // Soft ambient shadow beneath dragon
      ctx.save();
      ctx.fillStyle = p.shadowColor;
      ctx.globalAlpha = p.shadowAlpha;
      ctx.beginPath();
      ctx.ellipse(-2, 6, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw both wings
      this._drawWing(ctx, -1, flap, this.bank);
      this._drawWing(ctx, 1, flap, this.bank);

      // Torso
      const bodyGrad = ctx.createLinearGradient(-12, 0, 12, 0);
      bodyGrad.addColorStop(0, p.bodySecondary);
      bodyGrad.addColorStop(0.5, p.bodyPrimary);
      bodyGrad.addColorStop(1, p.bodyHighlight);

      ctx.save();
      ctx.fillStyle = bodyGrad;
      ctx.shadowColor = p.shadowColor;
      ctx.shadowBlur = p.glowBlur * 0.65;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(5, -5.5, -2, -4.6);
      ctx.quadraticCurveTo(-9, -3.5, -11, 0);
      ctx.quadraticCurveTo(-9, 3.5, -2, 4.6);
      ctx.quadraticCurveTo(5, 5.5, 10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Dorsal chest highlight / scales
      ctx.fillStyle = p.spineColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Neck & Head
      ctx.save();
      ctx.translate(9, 0);
      ctx.rotate(this.headTurn + this.headTilt);

      ctx.fillStyle = p.bodyPrimary;
      ctx.beginPath();
      ctx.moveTo(-2, -3.2);
      ctx.lineTo(5, -2.7);
      ctx.lineTo(5, 2.7);
      ctx.lineTo(-2, 3.2);
      ctx.closePath();
      ctx.fill();

      ctx.translate(5, 0);

      // Swept-back curved horns & cheek fins
      for (const side of [-1, 1]) {
        const hornGrad = ctx.createLinearGradient(0, side * 2, -10, side * 6);
        hornGrad.addColorStop(0, p.hornColor);
        hornGrad.addColorStop(1, p.hornTip);
        ctx.strokeStyle = hornGrad;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, side * 2.4);
        ctx.quadraticCurveTo(-4, side * 5.2, -9.5, side * 5.5);
        ctx.stroke();

        ctx.fillStyle = p.bodyHighlight;
        ctx.beginPath();
        ctx.moveTo(1, side * 3.4);
        ctx.lineTo(-2.8, side * 5.4);
        ctx.lineTo(-2.5, side * 2.8);
        ctx.closePath();
        ctx.fill();
      }

      // Sculpted dragon snout & skull
      const headGrad = ctx.createLinearGradient(-2, 0, 12, 0);
      headGrad.addColorStop(0, p.bodyPrimary);
      headGrad.addColorStop(1, p.bodyHighlight);
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.moveTo(-2, -3.6);
      ctx.quadraticCurveTo(3, -4.3, 6.5, -2.5);
      ctx.lineTo(11.5, -1.2);
      ctx.quadraticCurveTo(12.8, 0, 11.5, 1.2);
      ctx.lineTo(6.5, 2.5);
      ctx.quadraticCurveTo(3, 4.3, -2, 3.6);
      ctx.closePath();
      ctx.fill();

      // Snout crest ridge
      ctx.fillStyle = p.spineColor;
      ctx.beginPath();
      ctx.ellipse(5.5, 0, 2.8, 0.7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive glowing eyes (with blink animation)
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(3.8, side * 2.25);
        ctx.rotate(side * 0.25);
        ctx.scale(1, this.blinkScale);

        ctx.shadowColor = p.eyeGlow;
        ctx.shadowBlur = this.palette.glowBlur;
        ctx.fillStyle = p.eyeColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.85, 1.05, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0.5, -side * 0.2, 0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      ctx.restore(); // end head/neck
      ctx.restore(); // end dragon transform
    }

    _tick(now) {
      if (this.destroyed) return;
      const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
      this.lastFrameTime = now;

      if (this.hasMoved && this.ctx && this.canvas) {
        this._updatePhysics(dt);

        const ctx = this.ctx;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.width, this.height);

        const scale = this._getEffectiveScale();
        this._drawTrail(ctx);
        this._drawParticles(ctx);
        this._drawTail(ctx, scale);
        this._drawDragonBodyAndHead(ctx, scale);
      }

      this.rafId = requestAnimationFrame(this._tick);
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;

      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }

      document.removeEventListener('DOMContentLoaded', this._onDomReady);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerdown', this._onPointerDown);
      document.removeEventListener('mouseover', this._onMouseOver);
      document.removeEventListener('mouseout', this._onMouseOut);
      document.removeEventListener('mouseleave', this._onMouseLeaveDoc);
      window.removeEventListener('resize', this._onResize);
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
      window.removeEventListener('themechange', this._onEnvironmentChange);
      window.removeEventListener('storage', this._onEnvironmentChange);

      if (this.mediaQueryMotion && this.mediaQueryMotion.removeEventListener) {
        this.mediaQueryMotion.removeEventListener('change', this._onEnvironmentChange);
      }
      if (this.mediaQueryCoarse && this.mediaQueryCoarse.removeEventListener) {
        this.mediaQueryCoarse.removeEventListener('change', this._onEnvironmentChange);
      }
      if (this.observer) {
        this.observer.disconnect();
      }

      document.documentElement.classList.remove('dragon-cursor-hide-native');
      if (this.canvas) {
        this.canvas.remove();
      }
      this.canvas = null;
      this.ctx = null;
    }
  }

  global.DragonCursor = DragonCursor;
  global.initDragonCursor = function (options) {
    return new DragonCursor(options);
  };
})(window);