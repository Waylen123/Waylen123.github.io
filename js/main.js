/* =========================================================
   韦人仁 Waylen · 个人主页
   原生 JS，无依赖。
   交互：顶栏 / 移动菜单 / 滚动入场 / 视差 / 图墙联动 /
        卡片堆 / 手风琴 / 跑马灯 / 导航高亮
   ========================================================= */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ---------- 1. 顶栏 ---------- */
  var header = document.getElementById('siteHeader');
  function onHeader() {
    if (header) header.classList.toggle('is-stuck', window.scrollY > 40);
  }

  /* ---------- 2. 移动菜单 ---------- */
  var burger = document.getElementById('burger');
  var menu = document.getElementById('mobileMenu');
  function setMenuState(open) {
    if (!burger || !menu) return;
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', open ? 'false' : 'true');
    [].slice.call(menu.querySelectorAll('a')).forEach(function (a) {
      a.tabIndex = open ? 0 : -1;
    });
    document.body.style.overflow = open ? 'hidden' : '';
  }
  function closeMenu() { setMenuState(false); }
  if (burger) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      setMenuState(!open);
    });
  }
  if (menu) menu.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  closeMenu();

  /* ---------- 3. 滚动入场 ---------- */
  var revealEls = [].slice.call(document.querySelectorAll('[data-reveal]'));
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var d = parseInt(en.target.getAttribute('data-delay') || '0', 10);
        setTimeout(function () { en.target.classList.add('is-in'); }, d);
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- 4. 手风琴（同时只开一个） ---------- */
  var acc = document.getElementById('accordion');
  if (acc) {
    acc.addEventListener('click', function (e) {
      var btn = e.target.closest('.acc__btn');
      if (!btn) return;
      var open = btn.getAttribute('aria-expanded') === 'true';
      acc.querySelectorAll('.acc__btn').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
      if (!open) btn.setAttribute('aria-expanded', 'true');
    });
  }

  /* ---------- 5. 跑马灯：克隆一份实现无缝循环 ---------- */
  var track = document.getElementById('marqueeTrack');
  if (track) {
    [].slice.call(track.children).forEach(function (c) {
      var clone = c.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    });
  }

  /* ---------- 6. 导航高亮 ---------- */
  var navLinks = [].slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  var navMap = navLinks.map(function (a) {
    return { link: a, sec: document.querySelector(a.getAttribute('href')) };
  }).filter(function (x) { return x.sec; });
  if (navMap.length && 'IntersectionObserver' in window) {
    var navIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navMap.forEach(function (m) { m.link.classList.toggle('is-active', m.sec === en.target); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navMap.forEach(function (m) { navIo.observe(m.sec); });
  }

  /* ---------- 8. 视差 / 图墙 / 环形卡片：一个 rAF 循环搞定 ---------- */
  var parallaxEls = [].slice.call(document.querySelectorAll('[data-parallax]'));
  var wallRows = [].slice.call(document.querySelectorAll('.wall__row'));
  var wallSection = document.querySelector('.wall');
  var orbit = document.getElementById('orbit');
  var orbitCards = [].slice.call(document.querySelectorAll('.card3d'));
  var orbitIndexEl = document.getElementById('orbitIndex');
  var orbitOutro = document.getElementById('orbitOutro');

  /* 图墙每排的实际可位移距离（px）。
     行宽不足一屏时（大屏 / 超宽窗口），先借用另一排的照片补齐，
     避免滑动到末端时右边露出一大块空白；位移量同时受「行宽 - 视口宽」限制，
     所以任何窗口宽度下都不会滑出内容。 */
  var wallTravel = [];
  var wallStagger = [];
  var STAGGER = 40;                 // 第二排恒定错位，避免两排在滚动中正好对齐成一格格网格
  function cloneInto(row, node) {
    var c = node.cloneNode(true);
    c.setAttribute('data-clone', '');
    if (c.tagName === 'IMG') { c.setAttribute('alt', ''); c.setAttribute('aria-hidden', 'true'); }
    row.appendChild(c);
  }
  function measureWall() {
    var vw = window.innerWidth;
    /* 先清掉上次（resize 前）补的克隆，再取快照，避免重复叠加 */
    wallRows.forEach(function (row) {
      [].slice.call(row.querySelectorAll('[data-clone]')).forEach(function (n) { row.removeChild(n); });
    });
    var snap = wallRows.map(function (r) { return [].slice.call(r.children); });
    wallRows.forEach(function (row, i) {
      /* 不够宽：先借用另一排的照片补齐（轮转 3 位，避免两排同一张图正好上下相邻） */
      if (row.scrollWidth < vw + 8) {
        var other = snap[1 - i] || snap[i];
        var rot = Math.min(3, other.length - 1);
        other.slice(rot).concat(other.slice(0, rot)).forEach(function (k) { cloneInto(row, k); });
      }
      var guard = 0;
      while (row.scrollWidth < vw + 8 && guard < 2) {
        [].slice.call(row.children).forEach(function (k) {
          if (k.hasAttribute('data-clone')) return;
          cloneInto(row, k);
        });
        guard++;
      }
      var slack = Math.max(0, row.scrollWidth - vw);
      var st = i === 0 ? 0 : Math.min(STAGGER, Math.round(slack * 0.4));   // 余量小时错位同步收小，不吃掉位移
      /* 位移控制在 12vw 以内，滚动幅度与原来的 10% 观感一致 */
      wallTravel[i] = Math.min(slack - st, Math.max(48, vw * 0.12));
      wallStagger[i] = st;
    });
  }

  var staticCache = new Map();
  function getStatic(el) {
    var c = staticCache.get(el);
    if (!c) {
      var prev = el.style.transform;
      el.style.transform = 'none';
      var r = el.getBoundingClientRect();
      el.style.transform = prev;
      c = { top: r.top, height: r.height, sy: window.scrollY };
      staticCache.set(el, c);
    }
    return c;
  }

  function frame() {
    var vh = window.innerHeight;
    var sy = window.scrollY;

    /* 一帧内：先把要用的布局尺寸全部读完，再统一写 transform，
       避免「读 → 写 → 读」触发同步重排（layout thrashing） */
    if (!reduce) parallaxEls.forEach(getStatic);          // 预热静态位置缓存
    var wallRect = (wallRows.length && wallSection) ? wallSection.getBoundingClientRect() : null;
    var orbitRect = (orbit && orbitCards.length) ? orbit.getBoundingClientRect() : null;
    var orbitTotal = (orbit && orbitCards.length) ? orbit.offsetHeight - vh : 0;

    /* 视差：基于未变换的静态布局位置计算，避免自身 transform 污染测量形成反馈闭环 */
    if (!reduce) {
      parallaxEls.forEach(function (el) {
        var c = getStatic(el);
        var topNow = c.top + (sy - c.sy);
        if (topNow + c.height < -200 || topNow > vh + 200) return;
        var speed = parseFloat(el.getAttribute('data-parallax')) || 0;
        var mid = topNow + c.height / 2 - vh / 2;
        el.style.transform = 'translate3d(0,' + (-mid * speed).toFixed(2) + 'px,0)';
      });
    }

    /* 图墙：两排反向平移，首尾都贴边（位移量 = 行宽 - 视口宽，见 measureWall） */
    if (wallRect) {
      var pWall = clamp((vh - wallRect.top) / (vh + wallRect.height), 0, 1);   // 0→1 随滚动
      wallRows.forEach(function (row, i) {
        var t = wallTravel[i] || 0;
        var s = wallStagger[i] || 0;
        var x = i === 0 ? -t * pWall : -(t * (1 - pWall) + s);   // 第一排向左、第二排向右
        row.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
      });
    }

    /* 卡片堆：一张张斜着飞走；往回滚原路叠回（纯进度函数，天然可逆） */
    if (orbitRect) {
      var total = orbitTotal;
      var pOrbit = total > 0 ? clamp((-orbitRect.top) / total, 0, 1) : 0;
      var n = orbitCards.length;
      var seg = 1 / n;
      var vw = window.innerWidth, vh2 = vh;
      var front = pOrbit / seg;                       // 0 → n，表示「已经飞走了几张」
      var active = Math.min(n - 1, Math.floor(front + 0.5));   // 当前压在顶上那张

      orbitCards.forEach(function (card, i) {
        // 该卡自己的飞出进度：0 静止在堆里，1 完全飞走
        var local = clamp((pOrbit - i * seg) / seg, 0, 1);
        // 堆内深度：上面还压着几张（随前面卡飞走而减小）
        var depth = clamp(i - front, 0, n);
        var dir = i % 2 === 0 ? 1 : -1;          // 偶数往右斜上，奇数往左斜上

        // 静止态（堆叠）：越深越往下、越歪、越小，像一摞牌
        var restY = depth * 14;
        var restX = depth * 4;
        var restRot = dir * depth * 2.2;
        var restScale = 1 - depth * 0.045;

        // 飞出位移（同一条路径正反向都成立）
        var outX = dir * local * vw * 0.95;
        var outY = -local * vh2 * 0.7;
        var outRot = dir * local * 22;

        var x = restX + outX;
        var y = restY + outY;
        var rot = restRot + outRot;
        var scale = restScale - local * 0.08;
        var op = local < 0.55 ? 1 : 1 - (local - 0.55) / 0.45;

        card.style.transform =
          'translate(-50%,-50%) translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' +
          ' rotate(' + rot.toFixed(2) + 'deg) scale(' + scale.toFixed(3) + ')';
        card.style.opacity = op.toFixed(3);
        card.style.zIndex = String(n - i);
        card.style.pointerEvents = (i === active && local < 0.2) ? 'auto' : 'none';
      });

      if (orbitIndexEl) {
        orbitIndexEl.textContent = ('0' + (active + 1)).slice(-2);
      }
      if (orbitOutro) {
        var allGone = pOrbit > 0.93;          // 四张都飞走后，淡入收尾文案
        orbitOutro.classList.toggle('is-on', allGone);
        orbitOutro.setAttribute('aria-hidden', allGone ? 'false' : 'true');
      }
    }
  }

  var scheduled = false;
  function onScroll() {
    onHeader();
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; frame(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { staticCache.clear(); measureWall(); frame(); }, { passive: true });
  measureWall();
  onScroll();
  frame();
})();
