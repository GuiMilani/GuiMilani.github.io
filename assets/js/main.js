(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff2a2a';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- ASCII portrait: drawn character by character ---------- */

  const canvas = document.getElementById('ascii');
  const lines = window.PORTRAIT || [];
  const ctx = canvas.getContext('2d');
  const cells = [];
  {
    const rnd = mulberry32(7);
    lines.forEach((line, y) => [...line].forEach((c, x) => {
      if (c !== ' ') cells.push({ x, y, c, a: rnd() < 0.015 });
    }));
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
  }
  let size = 0;
  let drawn = 0;
  function sizeCanvas() {
    const px = Math.floor(canvas.parentElement.getBoundingClientRect().width);
    if (!px || px === size) return false;
    size = px;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    canvas.width = canvas.height = Math.floor(px * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  function drawCells(from, to) {
    const cell = size / lines.length;
    ctx.font = `bold ${(cell * 1.6).toFixed(2)}px ${MONO}`;
    const ink = '#111', acc = accent();
    for (let i = from; i < to; i++) {
      const k = cells[i];
      ctx.fillStyle = k.a ? acc : ink;
      ctx.fillText(k.c, k.x * cell, (k.y + 1) * cell);
    }
  }
  function revealPortrait() {
    sizeCanvas();
    if (reduced) { drawCells(0, cells.length); drawn = cells.length; return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 2200);
      const target = Math.ceil(t * t * cells.length);
      drawCells(drawn, target);
      drawn = target;
      if (drawn < cells.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  addEventListener('resize', () => {
    if (sizeCanvas()) { ctx.clearRect(0, 0, size, size); drawCells(0, drawn); }
  });
  revealPortrait();

  /* ---------- typed line under the name ---------- */

  const typed = document.getElementById('typed');
  const cursor = document.getElementById('cursor');
  const roles = ["Hello, I'm Guilherme.", "Full Stack Developer.", "DevOps.", "Creative Programming.", "Cyber Security Student.", "Machine Learning Researcher.", "Culturally Engaged.", "Welcome to my portfolio."];
  function typeLoop(i = 0) {
    const text = roles[i % roles.length];
    if (reduced) { typed.textContent = roles[0]; return; }
    let n = 0;
    cursor.classList.add('typing');
    const t = setInterval(() => {
      typed.textContent = text.slice(0, ++n);
      if (n < text.length) return;
      clearInterval(t);
      cursor.classList.remove('typing');
      setTimeout(() => {
        // erase at once, like the artefatos list giving a name back
        typed.textContent = '';
        typeLoop(i + 1);
      }, 2600);
    }, 45);
  }
  setTimeout(() => typeLoop(), 600);

  /* ---------- index + counter follow the section being read ---------- */

  const sections = [...document.querySelectorAll('section[data-n]')];
  const rows = [...document.querySelectorAll('.index .item')];
  const counter = document.getElementById('counter');
  const total = sections.length;
  const pad = (n) => String(n).padStart(3, '0');
  function track() {
    const line = innerHeight * 0.35;
    let current = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < line) current = i + 1; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = total;
    rows.forEach((r, i) => r.classList.toggle('active', i + 1 === current));
    counter.textContent = `${pad(current)}/${pad(total)}`;
  }
  addEventListener('scroll', track, { passive: true });
  addEventListener('resize', track);
  track();

  /* ---------- the square: turns with scroll, and on its own while the radio plays ---------- */

  const square = document.getElementById('square');
  const DEG_PER_PX = (360 * 8) / 10000;
  let lastY = scrollY, travelled = 0, shown = 0, spin = 0, energy = 0, target = 0, lastT = performance.now();
  function frame(t) {
    travelled += scrollY - lastY;
    lastY = scrollY;
    const dt = Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    shown += (travelled - shown) * (1 - Math.exp(-dt / (0.2 / 3)));
    energy += (target - energy) * (1 - Math.exp(-dt / 0.6));
    spin += dt * 90 * energy;
    square.style.transform = `rotate(${(shown * DEG_PER_PX + spin).toFixed(2)}deg)`;
    requestAnimationFrame(frame);
  }
  if (!reduced) requestAnimationFrame(frame);

  /* ---------- radio ---------- */

  const player = document.getElementById('player');
  const radio = document.getElementById('radio');
  radio.addEventListener('click', () => {
    if (player.paused) {
      player.volume = 0.4;
      player.play().catch(() => {});
      radio.textContent = '■ radio';
      radio.setAttribute('aria-pressed', 'true');
      target = 1;
    } else {
      player.pause();
      radio.textContent = '▷ radio';
      radio.setAttribute('aria-pressed', 'false');
      target = 0;
    }
  });

  /* ---------- clock + age ---------- */

  const clock = document.getElementById('clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick();
  setInterval(tick, 10000);
  const now = new Date();
  document.getElementById('age').textContent = now.getFullYear() - 2001;

  /* ---------- generative art (click to regenerate) ----------
     A truchet field of quarter arcs on a character grid, with some cells
     swapped for typed glyphs. A few marks take a colour, a new one each time. */

  const maze = document.getElementById('maze');
  const mctx = maze.getContext('2d');
  const GLYPHS = ['╱', '╲', '●', '○', '◜', '◞', '+', '×', '·'];
  const CELL = 12;
  let mazeSeed = Math.floor(Math.random() * 1e9);
  let mazeRaf = 0;
  function drawMaze() {
    cancelAnimationFrame(mazeRaf);
    const box = maze.parentElement.getBoundingClientRect().width;
    const cols = Math.max(8, Math.floor(box / CELL));
    const rowsN = cols;
    const w = cols * CELL, h = rowsN * CELL;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    maze.style.width = `${w}px`;
    maze.style.height = `${h}px`;
    maze.width = Math.floor(w * dpr);
    maze.height = Math.floor(h * dpr);
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mctx.clearRect(0, 0, w, h);

    const rnd = mulberry32(mazeSeed);
    const colour = `hsl(${Math.floor(rnd() * 360)} 90% 48%)`;
    const cells = [];
    for (let y = 0; y < rowsN; y++) {
      for (let x = 0; x < cols; x++) {
        const r = rnd();
        cells.push({ x, y, kind: r < 0.1 ? 'glyph' : 'arc', flip: rnd() < 0.5, g: GLYPHS[Math.floor(rnd() * GLYPHS.length)], c: rnd() < 0.06 });
      }
    }
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const ink = '#111';
    const half = CELL / 2;
    function drawCell(k) {
      const px = k.x * CELL, py = k.y * CELL;
      mctx.strokeStyle = mctx.fillStyle = k.c ? colour : ink;
      if (k.kind === 'glyph') {
        mctx.font = `bold ${CELL}px ${MONO}`;
        mctx.textAlign = 'center';
        mctx.textBaseline = 'middle';
        mctx.fillText(k.g, px + half, py + half + 1);
        return;
      }
      mctx.lineWidth = 1.6;
      mctx.beginPath();
      if (k.flip) {
        mctx.arc(px, py, half, 0, Math.PI / 2);
        mctx.moveTo(px + CELL - half, py + CELL);
        mctx.arc(px + CELL, py + CELL, half, Math.PI, Math.PI * 1.5);
      } else {
        mctx.moveTo(px + CELL, py + half);
        mctx.arc(px + CELL, py, half, Math.PI / 2, Math.PI);
        mctx.moveTo(px, py + half);
        mctx.arc(px, py + CELL, half, Math.PI * 1.5, Math.PI * 2);
      }
      mctx.stroke();
    }
    if (reduced) { cells.forEach(drawCell); return; }
    const start = performance.now();
    let done = 0;
    const step = (now) => {
      const t = Math.min(1, (now - start) / 900);
      const target = Math.ceil(t * cells.length);
      for (; done < target; done++) drawCell(cells[done]);
      if (done < cells.length) mazeRaf = requestAnimationFrame(step);
    };
    mazeRaf = requestAnimationFrame(step);
  }
  maze.addEventListener('click', () => { mazeSeed = Math.floor(Math.random() * 1e9); drawMaze(); });
  let mazeWidth = maze.parentElement.getBoundingClientRect().width;
  addEventListener('resize', () => {
    const w = maze.parentElement.getBoundingClientRect().width;
    if (w !== mazeWidth) { mazeWidth = w; drawMaze(); }
  });
  drawMaze();

  /* ---------- logos that are not in the repo yet fall back to a name plate ---------- */

  document.querySelectorAll('.logo[data-fallback] img').forEach((img) => {
    const plate = () => { img.parentElement.classList.add('plate'); img.parentElement.textContent = img.parentElement.dataset.fallback; };
    if (img.complete && !img.naturalWidth) plate();
    else img.addEventListener('error', plate);
  });

  /* ---------- negative flash on the way to /artefatos/ ---------- */

  document.getElementById('door').addEventListener('click', (e) => {
    if (reduced || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const layer = document.createElement('div');
    layer.className = 'flash-layer';
    document.body.appendChild(layer);
    try { sessionStorage.setItem('flash-arrival', '1'); } catch (err) {}
    const href = e.currentTarget.href;
    setTimeout(() => { location.href = href; }, 90);
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) document.querySelectorAll('.flash-layer').forEach((n) => n.remove());
  });
})();
