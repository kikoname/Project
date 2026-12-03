/* The Kartoonista — shared site script (no build step).
   Content comes from content/site.json and content/projects.json, edited in Pages CMS. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const page = document.body.dataset.page;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  const year = d => (d || '').slice(0, 4);
  const img = x => (x && typeof x === 'object' ? x.image : x) || '';
  const rel = s => String(s || '').replace(/^\/(?!\/)/, '');
  const statusKey = s => slugify(s || '');
  const arrowSvg = dir => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;

  const getJSON = url => fetch(url, { cache: 'no-cache' }).then(r => r.json());

  async function load() {
    const [site, raw] = await Promise.all([getJSON('content/site.json'), getJSON('content/projects.json')]);
    const seen = {};
    const projects = raw
      .filter(p => p && p.title && !p.hidden && (p.images || []).some(img))
      .map(p => {
        let slug = slugify(p.title);
        seen[slug] = (seen[slug] || 0) + 1;
        if (seen[slug] > 1) slug += '-' + seen[slug];
        // paths are stored as /projects/...; use them relative so the site also works inside a sub-folder preview
        const images = (p.images || []).filter(img).map(x => ({ ...(typeof x === 'object' ? x : {}), image: rel(img(x)) }));
        return { ...p, slug, images, cover: images[0].image, thumb: p.thumb ? rel(p.thumb) : images[0].image };
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return { site, projects };
  }

  /* ---------- chrome: header, rails, footer ---------- */
  function chrome(site) {
    const name = site.name || 'The Kartoonista';
    const links = [['index.html', 'Work', 'home'], ['about.html', 'About', 'about'], ['contact.html', 'Contact', 'contact']];
    const header = document.createElement('header');
    header.className = 'site-header';
    header.innerHTML = `
      <a class="logo" href="index.html" aria-label="${esc(name)}, home"><span class="logo-mark" aria-hidden="true"></span>${esc(name)}</a>
      <button class="menu-btn" aria-expanded="false" aria-controls="nav"><span class="neon-dot"></span>Menu</button>
      <nav class="nav" id="nav">${links.map(([h, t, k]) => `<a href="${h}"${(page === k || (page === 'project' && k === 'home')) ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
    document.body.prepend(header);
    const menu = $('.menu-btn', header);
    menu.addEventListener('click', () => {
      const open = document.body.classList.toggle('menu-open');
      menu.setAttribute('aria-expanded', open);
      menu.lastChild.textContent = open ? 'Close' : 'Menu';
    });

    const rail = document.createElement('div');
    rail.className = 'rail rail-left';
    rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = `<span class="vertical">${esc(name)} — ${esc(site.role || 'Painter')} — ${esc(site.location || '')}</span>`;
    const prog = document.createElement('div');
    prog.className = 'rail-progress';
    prog.setAttribute('aria-hidden', 'true');
    prog.innerHTML = '<i></i>';
    document.body.append(rail, prog);

    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="footer-blob" aria-hidden="true"></div>
      <p class="eyebrow">Commissions, exhibitions, available works</p>
      <a class="footer-cta display" href="contact.html">Let's talk <span class="arrow-up">↗</span></a>
      <div class="footer-row">
        <span>© ${new Date().getFullYear()} ${esc(name)}</span>
        <nav>${(site.socials || []).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join('')}${site.email ? `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ''}</nav>
      </div>`;
    document.body.append(footer);

    let last = 0;
    const onScroll = () => {
      const y = scrollY;
      header.classList.toggle('scrolled', y > 30);
      header.classList.toggle('hide', y > 400 && y > last && !document.body.classList.contains('menu-open'));
      last = y;
      const max = document.documentElement.scrollHeight - innerHeight;
      prog.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- motion ---------- */
  function smooth() {
    if (reduce || !window.Lenis) return;
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  function splitWords(el) {
    const lines = el.textContent.split('\n');
    let i = 0;
    el.innerHTML = lines.map(line => line.split(/\s+/).filter(Boolean).map(w => `<span class="w"><span style="--i:${i++}">${esc(w)}</span></span>`).join(' ')).join('<br>');
    el.classList.add('split');
  }

  let io;
  function reveal(root = document) {
    io = io || new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('.reveal, .reveal-img, .split', root).forEach(el => io.observe(el));
  }

  /* Pick a soft tint from an image: its average colour mixed with the paper colour */
  function tintFrom(src, cb) {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 12;
        const x = c.getContext('2d');
        x.drawImage(im, 0, 0, 12, 12);
        const d = x.getImageData(0, 0, 12, 12).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const n = d.length / 4, mix = (v, p) => Math.round(v / n * 0.42 + p * 0.58);
        cb(`rgb(${mix(r, 244)}, ${mix(g, 239)}, ${mix(b, 230)})`);
      } catch (e) { /* ignore */ }
    };
    im.src = src;
  }

  /* Shrink vertical display type until it fits its box */
  function fitVertical(el, maxH) {
    let size = parseFloat(getComputedStyle(el).fontSize);
    const tallest = () => Math.max(...$$('.vertical', el).map(v => v.getBoundingClientRect().height));
    for (let i = 0; i < 60 && tallest() > maxH() && size > 28; i++) {
      size -= 4;
      el.style.fontSize = size + 'px';
    }
  }

  /* Drag-to-scroll for horizontal reels */
  function dragScroll(el) {
    let down = false, sx = 0, sl = 0, moved = 0;
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = el.scrollLeft; });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - sx;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 5) el.classList.add('dragging');
      el.scrollLeft = sl - dx;
    });
    addEventListener('pointerup', () => { if (!down) return; down = false; setTimeout(() => el.classList.remove('dragging'), 0); });
  }

  /* ---------- pages ---------- */
  function home({ site, projects }) {
    const main = $('main');
    const featured = projects.filter(p => p.featured);
    const slides = (featured.length ? featured : projects).slice(0, 6);
    const words = (site.name || 'The Kartoonista').split(/\s+/);
    const big = words.pop();
    const dur = 6500;

    main.innerHTML = `
      <section class="hero" aria-label="Featured works">
        <div class="hero-word display" aria-hidden="true">
          ${words.length ? `<span class="vertical outline">${esc(words.join(' '))}</span>` : ''}
          <span class="vertical">${esc(big)}</span>
        </div>
        <h1 class="sr-only" style="position:absolute;left:-9999px">${esc(site.name)} — ${esc(site.role)}</h1>
        <div class="hero-stage">
          ${slides.map((p, i) => `
            <article class="slide${i === 0 ? ' is-active' : ''}" aria-hidden="${i !== 0}">
              <a href="project.html#${p.slug}" tabindex="${i === 0 ? 0 : -1}">
                <div class="slide-media"><img src="${esc(p.cover)}" alt="${esc(p.title)}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></div>
                <div class="slide-caption"><h2>${esc(p.title)}</h2><p>${esc([p.medium, year(p.date)].filter(Boolean).join(' · '))}</p></div>
              </a>
            </article>`).join('')}
        </div>
        <div class="hero-badge"><span class="neon-dot"></span>${esc(site.role || 'Painter')}${site.location ? ' · ' + esc(site.location) : ''}</div>
        <div class="hero-controls">
          <span class="counter"><b class="cur">01</b> / ${String(slides.length).padStart(2, '0')}</span>
          <span class="bar"><i style="--dur:${dur}ms"></i></span>
          <button class="arrow prev" aria-label="Previous work">${arrowSvg('l')}</button>
          <button class="arrow next" aria-label="Next work">${arrowSvg('r')}</button>
        </div>
      </section>

      <section class="intro">
        <h1 class="display" id="headline">${esc(site.headline || '')}</h1>
        <div class="reveal">
          <p>${esc(site.tagline || '')}</p>
          <svg class="squiggle" viewBox="0 0 64 14" fill="none" stroke="var(--terracotta)" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M2 7c5-6 9-6 14 0s9 6 14 0 9-6 14 0 9 6 14 0"/></svg>
        </div>
      </section>

      <section aria-labelledby="latest">
        <div class="section-head">
          <div><p class="eyebrow reveal">Latest</p><h2 class="display reveal" id="latest">New on the easel</h2></div>
          <div class="controls"><button class="arrow reel-prev" aria-label="Scroll back">${arrowSvg('l')}</button><button class="arrow reel-next" aria-label="Scroll forward">${arrowSvg('r')}</button></div>
        </div>
        <div class="reel" tabindex="0" aria-label="Latest works, scroll sideways">
          ${projects.slice(0, 8).map((p, i) => `
            <a class="reel-card reveal" style="--d:${(i % 4) * 0.08}s" href="project.html#${p.slug}">
              <div class="frame"><img src="${esc(p.thumb)}" alt="${esc(p.title)}" loading="lazy" draggable="false"></div>
              <div class="card-meta"><h3>${esc(p.title)}</h3><span>${year(p.date)}</span></div>
            </a>`).join('')}
        </div>
      </section>

      ${(site.marquee || []).length ? `<div class="marquee" aria-hidden="true"><div class="marquee-track">${[0, 1].map(() => [...site.marquee, ...site.marquee].map(w => `<span>${esc(w)}</span>`).join('')).join('')}</div></div>` : ''}

      <section class="gallery-wrap" aria-labelledby="all">
        <div class="section-head" style="padding:0">
          <div><p class="eyebrow reveal">Index</p><h2 class="display reveal" id="all">All works</h2></div>
          <span class="eyebrow">${projects.length} works</span>
        </div>
        <div class="filters" role="group" aria-label="Filter by series"></div>
        <div class="gallery">
          ${projects.map((p, i) => `
            <a class="tile reveal-img" style="--d:${(i % 3) * 0.1}s" data-series="${esc(p.series || '')}" href="project.html#${p.slug}">
              <div class="frame"><img src="${esc(p.thumb)}" alt="${esc(p.title)}" loading="lazy"></div>
              <div class="card-meta"><h3>${esc(p.title)}</h3><span>${year(p.date)}</span></div>
              ${p.status ? `<span class="status" data-s="${statusKey(p.status)}">${esc(p.status)}</span>` : ''}
            </a>`).join('')}
        </div>
      </section>`;

    // headline: words rise in; the last word gets the accent colour
    const h = $('#headline');
    splitWords(h);
    const lastWord = $$('.w > span', h).pop();
    if (lastWord) lastWord.innerHTML = `<em>${lastWord.innerHTML}</em>`;

    // hero carousel
    const hero = $('.hero');
    const ss = $$('.slide', hero), bar = $('.bar i', hero), cur = $('.cur', hero);
    let idx = 0, timer;
    const tints = [];
    ss.forEach((s, i) => tintFrom($('img', s).src, c => { tints[i] = c; if (i === idx) hero.style.setProperty('--tint', c); }));
    const go = n => {
      ss[idx].classList.remove('is-active'); ss[idx].setAttribute('aria-hidden', 'true'); $('a', ss[idx]).tabIndex = -1;
      idx = (n + ss.length) % ss.length;
      ss[idx].classList.add('is-active'); ss[idx].setAttribute('aria-hidden', 'false'); $('a', ss[idx]).tabIndex = 0;
      cur.textContent = String(idx + 1).padStart(2, '0');
      if (tints[idx]) hero.style.setProperty('--tint', tints[idx]);
      restart();
    };
    const restart = () => {
      clearTimeout(timer);
      bar.classList.remove('run'); void bar.offsetWidth;
      if (ss.length < 2 || reduce) return;
      bar.classList.add('run');
      timer = setTimeout(() => go(idx + 1), dur);
    };
    $('.next', hero).onclick = () => go(idx + 1);
    $('.prev', hero).onclick = () => go(idx - 1);
    hero.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(idx + 1); if (e.key === 'ArrowLeft') go(idx - 1); });
    let tx = null;
    hero.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) go(idx + (dx < 0 ? 1 : -1)); tx = null; });
    document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(timer) : restart());
    restart();
    const word = $('.hero-word', hero);
    const fit = () => { word.style.fontSize = ''; if (innerWidth > 900) fitVertical(word, () => innerHeight - $('.site-header').offsetHeight - 50); };
    document.fonts.ready.then(fit);
    addEventListener('resize', fit);

    // reel
    const reel = $('.reel');
    dragScroll(reel);
    const step = () => reel.clientWidth * 0.7;
    $('.reel-next').onclick = () => reel.scrollBy({ left: step(), behavior: 'smooth' });
    $('.reel-prev').onclick = () => reel.scrollBy({ left: -step(), behavior: 'smooth' });

    // filters
    const series = [...new Set(projects.map(p => p.series).filter(Boolean))];
    const fwrap = $('.filters');
    if (series.length > 1) {
      fwrap.innerHTML = ['All', ...series].map((s, i) => `<button class="chip" aria-pressed="${i === 0}" data-s="${esc(s)}">${esc(s)}</button>`).join('');
      fwrap.addEventListener('click', e => {
        const b = e.target.closest('.chip'); if (!b) return;
        $$('.chip', fwrap).forEach(c => c.setAttribute('aria-pressed', c === b));
        const s = b.dataset.s;
        $$('.tile').forEach(t => {
          const show = s === 'All' || t.dataset.series === s;
          t.classList.toggle('out', !show);
          if (show) t.classList.add('in');
        });
      });
    } else fwrap.remove();
  }

  function project({ site, projects }) {
    const main = $('main');
    const slug = decodeURIComponent(location.hash.slice(1)) || new URLSearchParams(location.search).get("p");
    addEventListener("hashchange", () => location.reload());
    const i = Math.max(0, projects.findIndex(p => p.slug === slug));
    const p = projects[i];
    if (!p) { main.innerHTML = '<section class="page-head"><h1 class="display">Not found</h1></section>'; return; }
    const next = projects[(i + 1) % projects.length];
    document.title = `${p.title} — ${site.name}`;
    const facts = [['Year', year(p.date)], ['Medium', p.medium], ['Size', p.size], ['Series', p.series], ['Status', p.status]].filter(f => f[1]);
    const subject = encodeURIComponent(`Enquiry: ${p.title}`);

    main.innerHTML = `
      <section class="project-hero">
        <div class="project-title display">
          <small class="vertical">${String(i + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}</small>
          <h1 class="vertical" style="margin:0;font-size:inherit">${esc(p.title)}</h1>
        </div>
        <div class="viewer">
          <div class="viewer-stage">
            ${p.images.map((x, k) => `
              <figure class="${k === 0 ? 'is-active' : ''}" aria-hidden="${k !== 0}">
                <img src="${esc(x.image)}" alt="${esc(p.title)}${x.caption ? ', ' + esc(x.caption) : ''}" ${k ? 'loading="lazy"' : 'fetchpriority="high"'}>
                ${x.caption ? `<figcaption>${esc(x.caption)}</figcaption>` : ''}
              </figure>`).join('')}
          </div>
          <div class="viewer-bar">
            <div class="thumbs">${p.images.map((x, k) => `<button aria-label="Image ${k + 1}" aria-current="${k === 0}"><img src="${esc(x.image)}" alt="" loading="lazy"></button>`).join('')}</div>
            ${p.images.length > 1 ? `<div style="display:flex;gap:10px;align-items:center"><span class="counter"><b class="cur">01</b> / ${String(p.images.length).padStart(2, '0')}</span><button class="arrow prev" aria-label="Previous image">${arrowSvg('l')}</button><button class="arrow next" aria-label="Next image">${arrowSvg('r')}</button></div>` : ''}
          </div>
        </div>
      </section>

      <section class="project-info">
        <dl class="facts reveal">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${k === 'Status' ? `<span class="status" data-s="${statusKey(v)}">${esc(v)}</span>` : esc(v)}</dd>`).join('')}</dl>
        <div class="project-desc reveal" style="--d:.1s">
          ${String(p.description || '').split(/\n{2,}/).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}
          ${site.email ? `<a class="btn" href="mailto:${esc(site.email)}?subject=${subject}"><span class="neon-dot"></span>Ask about this work</a>` : ''}
        </div>
      </section>

      ${next && next !== p ? `
      <a class="next-project reveal" href="project.html#${next.slug}">
        <div><p class="eyebrow">Next work</p><h2 class="display">${esc(next.title)} →</h2></div>
        <img src="${esc(next.thumb)}" alt="" loading="lazy">
      </a>` : ''}

      <div class="lightbox" role="dialog" aria-modal="true" aria-label="Image viewer"><button>Close ✕</button><img alt=""></div>`;

    const stage = $('.viewer-stage');
    const figs = $$('figure', stage), th = $$('.thumbs button'), cur = $('.cur');
    let k = 0;
    const tints = [];
    figs.forEach((f, n) => tintFrom($('img', f).src, c => { tints[n] = c; if (n === k) stage.style.background = c; }));
    const show = n => {
      figs[k].classList.remove('is-active'); figs[k].setAttribute('aria-hidden', 'true'); th[k].setAttribute('aria-current', 'false');
      k = (n + figs.length) % figs.length;
      figs[k].classList.add('is-active'); figs[k].setAttribute('aria-hidden', 'false'); th[k].setAttribute('aria-current', 'true');
      if (cur) cur.textContent = String(k + 1).padStart(2, '0');
      if (tints[k]) stage.style.background = tints[k];
    };
    th.forEach((b, n) => b.onclick = () => show(n));
    $('.next') && ($('.next').onclick = () => show(k + 1));
    $('.prev') && ($('.prev').onclick = () => show(k - 1));
    addEventListener('keydown', e => {
      if (lb.classList.contains('open')) { if (e.key === 'Escape') close(); return; }
      if (e.key === 'ArrowRight') show(k + 1);
      if (e.key === 'ArrowLeft') show(k - 1);
    });
    let tx = null;
    stage.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) show(k + (dx < 0 ? 1 : -1)); tx = null; });

    const lb = $('.lightbox');
    const close = () => lb.classList.remove('open');
    stage.addEventListener('click', e => { const im = e.target.closest('img'); if (!im) return; $('img', lb).src = im.src; $('img', lb).alt = im.alt; lb.classList.add('open'); $('button', lb).focus(); });
    lb.addEventListener('click', close);

    const title = $('.project-title');
    const fit = () => { title.style.fontSize = ''; if (innerWidth > 900) fitVertical(title, () => innerHeight - $('.site-header').offsetHeight - 60); };
    document.fonts.ready.then(fit);
    addEventListener('resize', fit);
  }

  function about({ site, projects }) {
    const main = $('main');
    const statement = esc(site.statement || '');
    const words = statement.split(' ');
    const marked = words.length > 1 ? words.slice(0, -2).join(' ') + ' <mark>' + words.slice(-2).join(' ') + '</mark>' : statement;
    main.innerHTML = `
      <header class="page-head">
        <h1 class="display" id="ph">About</h1>
        <span class="vertical">${esc(site.name)} · ${esc(site.role)}</span>
      </header>
      <section class="about-grid">
        <figure class="portrait reveal-img" style="margin:0">
          <div class="frame"><img src="${esc(rel(site.portrait) || (projects[0] && projects[0].cover) || '')}" alt="Portrait of ${esc(site.name)}"></div>
          <span class="vertical">Portrait — placeholder</span>
        </figure>
        <div class="about-text">
          ${statement ? `<p class="statement reveal">${marked}</p>` : ''}
          ${(site.about || []).map((t, n) => `<p class="reveal" style="--d:${n * 0.08}s">${esc(t)}</p>`).join('')}
          <div class="swatches reveal" aria-hidden="true">${['--terracotta', '--ochre', '--olive', '--peach', '--sage', '--sky', '--lilac', '--neon'].map(v => `<i style="background:var(${v})"></i>`).join('')}</div>
        </div>
      </section>
      ${(site.exhibitions || []).length ? `
      <section class="timeline">
        <h2 class="display reveal">Shows &amp; commissions</h2>
        <ol>${site.exhibitions.map((e, n) => `<li class="reveal" style="--d:${n * 0.06}s"><span class="y">${esc(e.year)}</span><span class="t">${esc(e.title)}</span><span class="p">${esc(e.place)}</span></li>`).join('')}</ol>
      </section>` : ''}`;
    splitWords($('#ph'));
  }

  function contact({ site }) {
    const main = $('main');
    main.innerHTML = `
      <header class="page-head">
        <h1 class="display" id="ph">Say hello</h1>
        <span class="vertical">${esc(site.location || '')}</span>
      </header>
      <section class="contact-grid">
        <div>
          <p class="contact-lead reveal">${esc(site.contactIntro || '')}</p>
          ${site.email ? `<a class="big-mail reveal" href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ''}
          <ul class="socials reveal">${(site.socials || []).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}<span>↗</span></a></li>`).join('')}</ul>
        </div>
        <form class="form reveal" style="--d:.12s" ${site.formAction ? `action="${esc(site.formAction)}" method="POST"` : ''}>
          <label>Name<input name="name" autocomplete="name" required></label>
          <label>Email<input name="email" type="email" autocomplete="email" required></label>
          <label>About
            <select name="topic"><option>A commission</option><option>An available work</option><option>An exhibition</option><option>Something else</option></select>
          </label>
          <label>Message<textarea name="message" required></textarea></label>
          <button class="btn" type="submit"><span class="neon-dot"></span>Send</button>
          <p class="form-note" aria-live="polite"></p>
        </form>
      </section>`;
    splitWords($('#ph'));
    const form = $('.form');
    form.addEventListener('submit', async e => {
      const note = $('.form-note', form);
      const data = new FormData(form);
      if (!site.formAction) {
        // No form service set up yet: open the visitor's email app with the message filled in
        e.preventDefault();
        const body = `${data.get('message')}\n\n— ${data.get('name')} (${data.get('email')})`;
        location.href = `mailto:${site.email}?subject=${encodeURIComponent(data.get('topic') + ' — website')}&body=${encodeURIComponent(body)}`;
        note.textContent = 'Opening your email app…';
        return;
      }
      e.preventDefault();
      note.textContent = 'Sending…';
      try {
        const r = await fetch(site.formAction, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error();
        form.reset();
        note.textContent = 'Thank you! Your message is on its way.';
      } catch (err) {
        note.textContent = `Something went wrong. You can also write to ${site.email}.`;
      }
    });
  }

  /* ---------- boot ---------- */
  load().then(data => {
    chrome(data.site);
    ({ home, project, about, contact })[page]?.(data);
    reveal();
    smooth();
    document.documentElement.classList.add('ready');
  }).catch(err => {
    console.error(err);
    $('main').innerHTML = '<p style="padding:120px 40px">Could not load the content. If you opened the file directly, run a local server (see README).</p>';
  });
})();
