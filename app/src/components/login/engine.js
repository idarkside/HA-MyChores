// Originally generated from the login animation mock-up; now maintained here directly.
// Login page animations: 28 flows (fun, scenes, boards). One is picked at random per page load.
/* eslint-disable */
// @ts-nocheck

export function createLoginEngine(ELEMENTS, HOOKS) {
const REDUCED = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const OPTIONS = [
  { id: 'sun', name: 'Sunrise', kind: 'fun', desc: 'The sun rises across the morning, afternoon and evening bar (the same bar the dashboard uses), the sky warms up, and the day settles at the current time. Wrong password: the sun dips back down.' },
  { id: 'ticks', name: 'Tick it off', kind: 'fun', desc: 'A mini chore list ticks itself off: Username, Password, Ready. Each box pops, then the card slides away. Wrong password: the password box shakes and stays unticked.' },
  { id: 'welcome', name: 'Welcome pop', kind: 'fun', desc: 'The logo bounces in. After logging in, a big avatar pops up with "Welcome back, Sam" and a burst of confetti in the theme colours. Wrong password: the logo shakes its head.' },
  { id: 'rocket', name: 'Rocket launch', kind: 'fun', desc: 'A rocket rumbles on the button and blasts off in a trail of smoke, and the dashboard drops in. Wrong password: it sputters, flips over and falls.' },
  { id: 'bubbles', name: 'Bubbles', kind: 'fun', desc: 'Bubbles float up and pop, revealing the dashboard. Wrong password: one bubble floats up and pops on the password box.' },
  { id: 'plane', name: 'Paper plane', kind: 'fun', desc: 'The login card folds up into a paper plane that loops and flies off the screen. Wrong password: the plane nosedives.' },
  { id: 'balloon', name: 'Balloon pop', kind: 'fun', desc: 'A balloon inflates while it signs in, then pops into a burst of colour. Wrong password: it deflates and whizzes away.' },
  { id: 'rainbow', name: 'Rainbow wipe', kind: 'fun', desc: 'A rainbow sweeps across the screen and leaves the dashboard behind. Wrong password: grey stripes peek in and retreat.' },
  { id: 'fireworks', name: 'Fireworks', kind: 'fun', desc: 'The screen goes dark and fireworks go off in the theme colours. Wrong password: one fizzles out.' },
  { id: 'ball', name: 'Bouncy ball', kind: 'fun', desc: 'A ball bounces across the screen, squishes as it lands, then grows to fill the screen. Wrong password: it bounces off the password box.' },
  { id: 'jelly', name: 'Jelly', kind: 'fun', desc: 'The card wobbles like jelly on arrival, then squishes and springs off the top. Wrong password: a red wobble.' },
  { id: 'stars', name: 'Night sky', kind: 'scene', desc: 'Twinkling stars behind the login, a shooting star, then morning arrives. Wrong password: a cloud drifts over and the stars dim.' },
  { id: 'broom', name: 'Clean sweep', kind: 'fun', desc: 'A broom sweeps the login off the screen in a puff of dust. Wrong password: it sweeps the password box clear.' },
  { id: 'rain', name: 'Chore rain', kind: 'fun', desc: 'Chore emoji rain down: brooms, laundry, plates, pets and books. Wrong password: a few sad raindrops.' },
  { id: 'flap', name: 'Flip board', kind: 'board', desc: 'An airport-style flip board shuffles letters and settles on WELCOME SAM. Wrong password: it flips to TRY AGAIN.' },
  { id: 'ocean', name: 'Under the sea', kind: 'scene', desc: 'Deep blue water, rising bubbles, swaying seaweed and a fish swimming past. Logging in sends a rush of bubbles up to the bright surface. Wrong password: a pufferfish swims over and puffs up.' },
  { id: 'aurora', name: 'Northern lights', kind: 'scene', desc: 'Green, teal and violet lights ripple across a starry sky behind the login. Logging in makes them blaze brightly before morning arrives. Wrong password: the lights fade grey and it starts to snow.' },
  { id: 'snow', name: 'Snow day', kind: 'scene', desc: 'Snow falls gently over a snowdrift. Logging in brings the sun up and the snow melts away. Wrong password: a blizzard gust blows across and rattles the card.' },
  { id: 'space', name: 'Deep space', kind: 'scene', desc: 'A ringed planet with an orbiting moon floats among stars. Logging in jumps to warp speed: stars streak past and the dashboard flashes in. Wrong password: a comet whizzes by and knocks the planet off balance.' },
  { id: 'led', name: 'Light-up sign', kind: 'board', desc: 'A glowing dot-matrix sign scrolls SIGNING IN, then WELCOME SAM slides in and flashes. Wrong password: it flashes TRY AGAIN in red.' },
  { id: 'slots', name: 'Chore slots', kind: 'board', desc: 'Three reels of chore symbols spin and land one by one on ✅ ✅ ✅: "Jackpot! Welcome, Sam". Wrong password: they land on a mismatch, "So close".' },
  { id: 'typewriter', name: 'Typewriter', kind: 'board', desc: 'A typewriter taps out "Dear Sam, Welcome back!" on lined paper, dings, and the page whips away. Wrong password: it types the password, crosses it out with XXXXXX and adds "Try again."' },
  { id: 'safe', name: 'Safe cracker', kind: 'board', desc: 'A safe dial spins left, right, left with clicks, then the card swings open like a safe door. Wrong password: the dial jams and a padlock pops up.' },
  { id: 'storm', name: 'Rainy day', kind: 'scene', desc: 'Grey clouds drift, rain streaks down and puddles ripple. Logging in parts the clouds for the sun and a rainbow. Wrong password: a flash of lightning and a thunderclap shake.' },
  { id: 'campfire', name: 'Campfire', kind: 'scene', desc: 'A crackling campfire under the stars with fireflies drifting about. Logging in sends the fireflies swirling up into the sky as morning comes. Wrong password: the fire puffs out in a cloud of smoke.' },
  { id: 'autumn', name: 'Autumn leaves', kind: 'scene', desc: 'Leaves drift and spin down past the login. Logging in sends a gust that whirls them up and carries the card away. Wrong password: the leaves pile up on the card.' },
  { id: 'tiles', name: 'Letter tiles', kind: 'board', desc: 'Wooden letter tiles with point values drop in one by one to spell WELCOME SAM: "42 points". Wrong password: they spell OOPS and tumble off.' },
  { id: 'neon', name: 'Neon sign', kind: 'board', desc: 'A neon WELCOME sign buzzes and flickers until it catches and glows. Wrong password: TRY AGAIN sputters, then goes dark.' },
];
let cur = OPTIONS[0];
let runId = 0;
const $ = s => document.querySelector(s);
const wait = ms => new Promise((res, rej) => { const id = runId; setTimeout(() => id === runId ? res() : rej('cancelled'), REDUCED() ? Math.min(ms, 250) : ms); });
const el = ELEMENTS;

function anim(node, cls, ms) { node.style.animation = 'none'; void node.offsetWidth; node.style.animation = `${cls} ${ms}ms cubic-bezier(.2,.8,.2,1) both`; }
function reset() {
  runId++;
  el.frame.getAnimations({ subtree: true }).forEach(a => { if (!(a instanceof CSSAnimation)) a.cancel(); });
  [el.login, el.brand, el.card, el.reg, el.formArea, el.altArea].forEach(n => n.removeAttribute('style'));
  el.frame.style.background = ''; el.msg.textContent = HOOKS.failMessage();
  el.fx.innerHTML = ''; el.sky.className = 'sky hidden'; el.sky.style.background = '';
  el.loginScreen.classList.remove('hidden'); el.dash.classList.add('hidden');
  [el.login, el.brand, el.logo, el.card, el.reg, el.dash, el.dashBody, el.u, el.pw, el.btn].forEach(n => { n.style.animation = ''; n.style.transform = ''; n.style.opacity = ''; });
  el.login.classList.remove('stagger'); el.dashBody.classList.remove('stagger');
  el.u.classList.remove('bad', 'focus'); el.pw.classList.remove('bad', 'focus');
  el.btn.textContent = el.btn.dataset.label || 'Log in'; el.btn.style.width = ''; el.btn.style.borderRadius = ''; el.btn.style.background = '';
  el.msg.classList.remove('show');
  el.formArea.classList.remove('hidden'); el.altArea.classList.add('hidden'); el.altArea.innerHTML = '';
  el.logo.querySelector('.tick').style.animation = ''; el.logo.querySelector('.tick').style.strokeDashoffset = '';
  el.dashBody.querySelectorAll('.skel').forEach(n => n.classList.remove('skel'));
}
async function press() { el.btn.classList.add('press'); await wait(120); el.btn.classList.remove('press'); }
function showDash(how = 'fadeIn', ms = 400) { el.dash.classList.remove('hidden'); anim(el.dash, how, ms); }
function hideLogin() { el.loginScreen.classList.add('hidden'); }
function confetti(n = 36) {
  const cols = [getComputedStyle(document.body).getPropertyValue('--p'), '#e0a43a', '#3b9bd6', '#6b6bdc', '#22a35a', '#ff6b9a'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'); c.className = 'conf';
    const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 220;
    c.style.setProperty('--x', `${Math.cos(a) * d}px`); c.style.setProperty('--y', `${Math.sin(a) * d + 160}px`); c.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    c.style.background = cols[i % cols.length]; c.style.animationDelay = `${Math.random() * 120}ms`;
    el.fx.appendChild(c);
  }
}

/* ---------- entrance + login per option ---------- */
const FLOWS = {
  sun: {
    enter: async () => {
      el.sky.className = 'sky'; el.sky.style.background = 'linear-gradient(#cfd8ec, var(--bg) 70%)';
      el.fx.innerHTML = '<div class="sunbar"><i><b style="background:var(--dot-m)"></b></i><i><b style="background:var(--dot-a)"></b></i><i><b style="background:var(--dot-e)"></b></i></div><div class="sun" id="sun"></div>';
      const sun = $('#sun'); const f = el.frame.clientWidth, h = el.frame.clientHeight;
      sun.style.transform = `translate(${16}px, ${h - 110}px)`; sun.style.transition = 'transform 1s ease-out';
      anim(el.login, 'riseIn', 500); await wait(60); sun.style.transform = `translate(${24}px, ${h - 170}px)`; await wait(500);
    },
    load: async () => {
      el.btn.innerHTML = '<span class="spinner"></span>';
      const sun = $('#sun'), f = el.frame.clientWidth, h = el.frame.clientHeight, bars = el.fx.querySelectorAll('.sunbar b');
      sun.style.transition = 'transform 1.4s cubic-bezier(.4,0,.2,1)';
      sun.style.transform = `translate(${f * .58}px, ${60}px)`;
      el.sky.style.background = 'linear-gradient(#ffe7b8, var(--bg) 70%)';
      bars[0].style.width = '100%'; await wait(500); bars[1].style.width = '70%'; await wait(900);
    },
    success: async () => { anim(el.login, 'fadeOut', 300); await wait(250); hideLogin(); anim(el.fx, 'fadeOut', 500); el.sky.style.background = 'var(--bg)'; el.dashBody.classList.add('stagger'); showDash('fadeIn', 400); },
    fail: async () => {
      const sun = $('#sun'), h = el.frame.clientHeight; sun.style.transition = 'transform .7s cubic-bezier(.5,0,.75,0)'; sun.style.transform = `translate(24px, ${h - 120}px)`;
      el.fx.querySelectorAll('.sunbar b').forEach(b => b.style.width = '0'); el.sky.style.background = 'linear-gradient(#c8cfdd, var(--bg) 70%)';
      el.btn.textContent = el.btn.dataset.label || 'Log in'; el.pw.classList.add('bad'); el.msg.classList.add('show');
    },
  },
  ticks: {
    enter: async () => { el.login.classList.add('stagger'); await wait(450); },
    load: async () => {
      el.formArea.classList.add('hidden'); el.altArea.classList.remove('hidden');
      el.altArea.innerHTML = '<div class="ticks"><div class="tk" id="t1"><span class="cb">✓</span>Username</div><div class="tk" id="t2"><span class="cb">✓</span>Password</div><div class="tk" id="t3"><span class="cb">✓</span>Ready to go</div></div>';
      anim(el.altArea, 'fadeIn', 200); await wait(350); $('#t1').classList.add('on'); await wait(450);
    },
    success: async () => { $('#t2').classList.add('on'); await wait(450); $('#t3').classList.add('on'); await wait(500); anim(el.login, 'slideOutL', 320); await wait(280); hideLogin(); el.dashBody.classList.add('stagger'); showDash('fadeIn', 250); },
    fail: async () => {
      const t2 = $('#t2'); t2.style.opacity = 1; t2.querySelector('.cb').style.borderColor = 'var(--off)'; t2.querySelector('.cb').textContent = '✕'; t2.querySelector('.cb').style.color = 'var(--off)'; anim(t2, 'shake', 450);
      await wait(900); el.altArea.classList.add('hidden'); el.formArea.classList.remove('hidden'); el.pw.classList.add('bad'); el.msg.classList.add('show');
    },
  },
  welcome: {
    enter: async () => { anim(el.logo, 'bounceIn', 700); anim(el.card, 'riseIn', 500); anim(el.reg, 'fadeIn', 500); await wait(600); },
    load: async () => { el.btn.innerHTML = '<span class="spinner"></span>'; anim(el.logo, 'wiggle', 600); await wait(1000); },
    success: async () => {
      const t = el.logo.querySelector('.tick'); t.style.animation = 'drawTick .4s forwards'; anim(el.logo, 'squash', 350); await wait(450);
      el.formArea.classList.add('hidden'); el.reg.style.opacity = 0; el.altArea.classList.remove('hidden');
      el.altArea.innerHTML = `<div class="welcome"><div class="big-av">${HOOKS.name().slice(0, 1).toUpperCase()}</div><h2>Welcome back, ${HOOKS.name()}!</h2><p>Let's see today's chores</p></div>`;
      confetti(); await wait(1500); anim(el.login, 'fadeOut', 300); await wait(280); hideLogin(); el.dashBody.classList.add('stagger'); showDash('fadeIn', 250);
    },
    fail: async () => { el.btn.textContent = el.btn.dataset.label || 'Log in'; anim(el.logo, 'nod', 600); el.pw.classList.add('bad'); el.msg.classList.add('show'); },
  },
};

/* ---------- 12 more fun flows ---------- */
const isReduced = REDUCED;
const D = ms => isReduced() ? 1 : ms;
const W = () => el.frame.clientWidth, H = () => el.frame.clientHeight;
function spawn(html, cls = '', style = {}) { const d = document.createElement('div'); d.className = 'sp ' + cls; d.innerHTML = html; Object.assign(d.style, style); el.fx.appendChild(d); return d; }
function pos(node) { const f = el.frame.getBoundingClientRect(), r = node.getBoundingClientRect(), b = el.frame.clientLeft; return { x: r.left - f.left - b + r.width / 2, y: r.top - f.top - b + r.height / 2, w: r.width, h: r.height }; }
// Runs a movement and waits for it. If the browser pauses animations (page hidden, phone app switched),
// don't hang: after the expected length plus a little, jump the movement to its end and carry on.
async function go(node, frames, ms, opts = {}) {
  const id = runId;
  const a = node.animate(frames, { duration: D(ms), easing: 'ease-in-out', fill: 'forwards', ...opts });
  const reps = opts.iterations && opts.iterations !== Infinity ? opts.iterations : 1;
  const limit = new Promise(r => setTimeout(r, reps * D(ms) + D(opts.delay || 0) + 250));
  await Promise.race([a.finished.catch(() => {}), limit]);
  if (id !== runId) throw 'cancelled';
  try { if (a.playState !== 'finished') a.finish(); } catch (e) {}
  return a;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const baseEnter = async () => { el.login.classList.add('stagger'); await wait(450); };
const spinLoad = async () => { el.btn.innerHTML = '<span class="spinner"></span>'; await wait(900); };
const baseFail = () => { el.btn.textContent = el.btn.dataset.label || 'Log in'; el.pw.classList.add('bad'); el.msg.classList.add('show'); };
const finish = (how = 'fadeIn', ms = 300) => { hideLogin(); el.dashBody.classList.add('stagger'); showDash(how, ms); };
const fadeLogin = (ms = 300) => go(el.login, [{ opacity: 1 }, { opacity: 0 }], ms).catch(() => {});
function burst(x, y, n, colours, dist = 110) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-.2, .2), d = rnd(dist * .6, dist);
    const s = spawn('', 'spark', { left: x + 'px', top: y + 'px', background: colours[i % colours.length] });
    s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 20}px) scale(.3)`, opacity: 0 }], { duration: D(rnd(700, 1000)), easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
  }
}
const THEME = () => [getComputedStyle(document.body).getPropertyValue('--p').trim(), '#e0a43a', '#3b9bd6', '#6b6bdc', '#22a35a', '#ff6b9a'];

Object.assign(FLOWS, {
  rocket: {
    enter: baseEnter,
    load: async () => { el.btn.innerHTML = '<span class="spinner"></span>'; anim(el.logo, 'wiggle', 600); await wait(900); },
    success: async () => {
      const p = pos(el.btn); el.btn.innerHTML = 'Lift off!';
      const r = spawn('🚀', 'emoji', { left: p.x - 24 + 'px', top: p.y - 90 + 'px', fontSize: '48px', transform: 'rotate(-45deg)' });
      await go(r, [{ transform: 'rotate(-45deg) translate(0,0)' }, { transform: 'rotate(-43deg) translate(-2px,1px)' }, { transform: 'rotate(-47deg) translate(2px,-1px)' }, { transform: 'rotate(-45deg) translate(0,0)' }], 400);
      const trail = setInterval(() => { const q = pos(r); const s = spawn('', 'puff', { left: q.x - 10 + rnd(-6, 6) + 'px', top: q.y + 20 + 'px' }); s.animate([{ transform: 'scale(.5)', opacity: .8 }, { transform: 'scale(2.2)', opacity: 0 }], { duration: 700, fill: 'forwards' }); }, 45);
      fadeLogin(500);
      try { await go(r, [{ transform: 'rotate(-45deg) translate(0,0)' }, { transform: `rotate(-45deg) translate(${H() * .7}px, ${-H() * .7}px)` }], 900, { easing: 'cubic-bezier(.5,0,.9,.5)' }); }
      finally { clearInterval(trail); }
      finish('dropIn', 450);
    },
    fail: async () => {
      const p = pos(el.btn); const r = spawn('🚀', 'emoji', { left: p.x - 24 + 'px', top: p.y - 90 + 'px', fontSize: '48px' });
      await go(r, [{ transform: 'rotate(-45deg) translateY(0)' }, { transform: 'rotate(-20deg) translate(30px,-60px)', offset: .4 }, { transform: 'rotate(60deg) translate(10px,-40px)', offset: .6 }, { transform: `rotate(140deg) translate(0, ${-(H() - p.y + 40)}px)` }], 1100, { easing: 'ease-in' });
      spawn('💨', 'emoji', { left: p.x + 'px', top: p.y - 40 + 'px', fontSize: '30px' }).animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-30px)' }], { duration: 900, fill: 'forwards' });
      baseFail(); anim(el.card, 'shake', 450);
    },
  },
  bubbles: {
    enter: baseEnter, load: spinLoad,
    success: async () => {
      for (let i = 0; i < 18; i++) {
        const size = rnd(18, 70), x = rnd(0, W() - size);
        const b = spawn('', 'bubble', { width: size + 'px', height: size + 'px', left: x + 'px', top: H() + 10 + 'px' });
        const dur = rnd(1400, 2200), sway = rnd(-30, 30);
        b.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${sway}px, ${-H() * .5}px)`, offset: .5 }, { transform: `translate(${-sway}px, ${-H() * .85}px) scale(1)`, opacity: 1, offset: .9 }, { transform: `translate(${-sway}px, ${-H() * .9}px) scale(1.5)`, opacity: 0 }], { duration: D(dur), delay: D(rnd(0, 500)), easing: 'ease-out', fill: 'forwards' });
      }
      await wait(500); fadeLogin(500); await wait(600); finish('fadeIn', 500);
    },
    fail: async () => {
      const p = pos(el.pw); const b = spawn('', 'bubble', { width: '44px', height: '44px', left: p.x - 22 + 'px', top: H() + 10 + 'px' });
      const lift = -(H() - p.y + 32);
      await go(b, [{ transform: 'translateY(0)' }, { transform: `translateY(${lift}px)` }], 900, { easing: 'ease-out' });
      await go(b, [{ transform: `translateY(${lift}px) scale(1)`, opacity: 1 }, { transform: `translateY(${lift}px) scale(1.8)`, opacity: 0 }], 200);
      baseFail(); anim(el.pw, 'shake', 450);
    },
  },
  plane: {
    enter: baseEnter, load: spinLoad,
    success: async () => {
      const p = pos(el.card);
      await go(el.card, [{ transform: 'none' }, { transform: 'scale(.5,.2) rotate(-8deg)', opacity: .6, offset: .6 }, { transform: 'scale(.05) rotate(-20deg)', opacity: 0 }], 450, { easing: 'ease-in' });
      anim(el.brand, 'fadeOut', 250); anim(el.reg, 'fadeOut', 250);
      const pl = spawn('✈️', 'emoji', { left: p.x - 22 + 'px', top: p.y - 22 + 'px', fontSize: '44px' });
      await go(pl, [{ transform: 'translate(0,0) rotate(0) scale(.6)' }, { transform: 'translate(-60px, 40px) rotate(-30deg) scale(1)', offset: .25 }, { transform: 'translate(40px, -60px) rotate(-20deg) scale(1.1)', offset: .55 }, { transform: `translate(${W()}px, ${-H() * .45}px) rotate(-30deg) scale(.8)` }], 1200);
      finish('slideInR', 380);
    },
    fail: async () => {
      const p = pos(el.card);
      const fold = await go(el.card, [{ transform: 'none' }, { transform: 'scale(.05) rotate(-20deg)', opacity: 0 }], 350, { easing: 'ease-in' });
      const pl = spawn('✈️', 'emoji', { left: p.x - 22 + 'px', top: p.y - 22 + 'px', fontSize: '44px' });
      await go(pl, [{ transform: 'translate(0,0) rotate(-30deg)' }, { transform: 'translate(60px,-40px) rotate(-10deg)', offset: .35 }, { transform: 'translate(90px,0) rotate(60deg)', offset: .6 }, { transform: `translate(110px, ${H() - p.y}px) rotate(100deg)` }], 1000, { easing: 'ease-in' });
      fold.cancel(); anim(el.card, 'popIn', 350); baseFail();
    },
  },
  balloon: {
    enter: baseEnter,
    load: async () => {
      el.btn.innerHTML = 'Blowing up…'; const p = pos(el.btn);
      const b = spawn('🎈', 'emoji', { left: p.x - 24 + 'px', top: p.y - 150 + 'px', fontSize: '48px' }); b.id = 'balloon';
      await go(b, [{ transform: 'scale(.3)' }, { transform: 'scale(1.2) translateY(-6px)', offset: .5 }, { transform: 'scale(1.5) translateY(0)', offset: .8 }, { transform: 'scale(1.9) translateY(-4px)' }], 1300, { easing: 'ease-out' });
    },
    success: async () => {
      const b = $('#balloon'), q = pos(b); b.remove();
      spawn('💥', 'emoji', { left: q.x - 30 + 'px', top: q.y - 30 + 'px', fontSize: '60px' }).animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: D(500), fill: 'forwards' });
      burst(q.x, q.y, 40, THEME(), 180); await wait(700); fadeLogin(300); await wait(300); finish();
    },
    fail: async () => {
      const b = $('#balloon');
      await go(b, [{ transform: 'scale(1.9)' }, { transform: 'scale(1.2) translate(-40px,-40px) rotate(-40deg)', offset: .3 }, { transform: 'scale(.8) translate(50px,-120px) rotate(60deg)', offset: .6 }, { transform: 'scale(.3) translate(-30px,-500px) rotate(-90deg)', opacity: 0 }], 1100, { easing: 'ease-in' });
      baseFail(); anim(el.card, 'shake', 450);
    },
  },
  rainbow: {
    enter: baseEnter, load: spinLoad,
    success: async () => {
      const r = spawn('<i></i><i></i><i></i><i></i><i></i><i></i><i></i>', 'rainbow');
      r.animate([{ transform: 'translateX(-130%) skewX(-15deg)' }, { transform: 'translateX(130%) skewX(-15deg)' }], { duration: D(1300), easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
      await wait(650); hideLogin(); showDash('fadeIn', 1); await wait(700);
    },
    fail: async () => {
      const r = spawn('<i></i><i></i><i></i>', 'rainbow grey');
      await go(r, [{ transform: 'translateX(-130%) skewX(-15deg)' }, { transform: 'translateX(-40%) skewX(-15deg)', offset: .5 }, { transform: 'translateX(-130%) skewX(-15deg)' }], 900);
      baseFail(); anim(el.card, 'shake', 450);
    },
  },
  fireworks: {
    enter: baseEnter, load: spinLoad,
    success: async () => {
      fadeLogin(400); el.frame.style.background = '#151922';
      for (let i = 0; i < 4; i++) {
        const x = rnd(W() * .2, W() * .8), y = rnd(H() * .15, H() * .45);
        const trail = spawn('', 'spark', { left: x + 'px', top: H() + 'px', background: '#fff' });
        await go(trail, [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${y - H()}px)`, opacity: .8 }], 380, { easing: 'ease-out' });
        trail.remove(); burst(x, y, 26, THEME(), rnd(90, 140));
      }
      await wait(700); el.frame.style.background = ''; finish('fadeIn', 500);
    },
    fail: async () => {
      const x = W() / 2, y = H() * .3; const trail = spawn('', 'spark', { left: x + 'px', top: H() + 'px', background: '#999' });
      await go(trail, [{ transform: 'translateY(0)' }, { transform: `translateY(${y - H()}px)` }], 500, { easing: 'ease-out' });
      trail.remove(); burst(x, y, 5, ['#999', '#bbb'], 30);
      spawn('fizz…', 'fizz', { left: x - 20 + 'px', top: y - 30 + 'px' }).animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: D(900), fill: 'forwards' });
      baseFail();
    },
  },
  ball: {
    enter: baseEnter, load: spinLoad,
    success: async () => {
      const ground = H() * .78, run = W() * .55;
      const b = spawn('', 'ball', { left: '-30px', top: ground - 28 + 'px' });
      fadeLogin(600);
      const hops = [[.15, -.42], [.38, 0], [.53, -.28], [.68, 0], [.78, -.15], [.88, 0], [.94, -.05], [1, 0]];
      const frames = [{ transform: 'translate(0,0)', offset: 0, easing: 'ease-out' }];
      hops.forEach(([o, h]) => frames.push({ transform: `translate(${run * o}px, ${h * H()}px) ${h === 0 ? 'scale(1.25,.75)' : 'scale(.95,1.05)'}`, offset: o, easing: h === 0 ? 'ease-out' : 'ease-in' }));
      await go(b, frames, 1700, { easing: 'linear' });
      await go(b, [{ transform: `translate(${run}px,0) scale(1)` }, { transform: `translate(${run}px,0) scale(30)`, opacity: 0 }], 450, { easing: 'ease-in' });
      finish('fadeIn', 250);
    },
    fail: async () => {
      const p = pos(el.pw); const b = spawn('', 'ball', { left: p.x - 14 + 'px', top: '-40px' });
      await go(b, [{ transform: 'translateY(0)', easing: 'ease-in' }, { transform: `translateY(${p.y - p.h / 2 + 12}px) scale(1.3,.7)`, offset: .5, easing: 'ease-out' }, { transform: `translateY(${p.y - 140}px)`, offset: .75, easing: 'ease-in' }, { transform: `translateY(${H()}px)` }], 1100);
      baseFail(); anim(el.pw, 'shake', 450);
    },
  },
  jelly: {
    enter: async () => { anim(el.card, 'jelly', 800); anim(el.brand, 'fadeIn', 400); await wait(600); },
    load: spinLoad,
    success: async () => {
      anim(el.card, 'jelly', 800); await wait(700);
      await go(el.login, [{ transform: 'none' }, { transform: 'scale(1.1,.6) translateY(80px)', offset: .4 }, { transform: 'scale(.6,1.5) translateY(-60px)', opacity: .6, offset: .7 }, { transform: 'scale(.1,2) translateY(-400px)', opacity: 0 }], 650, { easing: 'ease-in' });
      finish('popIn', 450);
    },
    fail: async () => { el.btn.textContent = el.btn.dataset.label || 'Log in'; el.card.style.background = 'var(--off-bg)'; anim(el.card, 'jelly', 800); await wait(500); el.card.style.background = ''; baseFail(); },
  },
  stars: {
    enter: async () => {
      el.sky.className = 'sky'; el.sky.style.background = 'linear-gradient(#0e1530, #263463 70%, #3a3f6b)'; el.brand.style.color = '#fff'; el.reg.style.color = '#c9cdf0';
      for (let i = 0; i < 40; i++) { const s = spawn('', 'star', { left: rnd(0, W()) + 'px', top: rnd(0, H() * .9) + 'px', width: rnd(1.5, 3.5) + 'px', height: rnd(1.5, 3.5) + 'px' }); s.animate([{ opacity: .2 }, { opacity: 1 }, { opacity: .2 }], { duration: rnd(900, 2200), iterations: Infinity, delay: rnd(0, 800) }); }
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      const s = spawn('', 'shoot', { left: W() * .05 + 'px', top: H() * .12 + 'px' });
      await go(s, [{ transform: 'translate(0,0) rotate(25deg)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(${W() * .9}px, ${H() * .35}px) rotate(25deg)`, opacity: 0 }], 900, { easing: 'ease-in' });
      el.sky.style.background = 'linear-gradient(#ffe7b8, var(--bg) 70%)'; anim(el.fx, 'fadeOut', 900); fadeLogin(500); await wait(700); el.sky.style.background = 'var(--bg)'; finish('fadeIn', 500);
    },
    fail: async () => {
      const c = spawn('☁️', 'emoji', { left: '-80px', top: H() * .18 + 'px', fontSize: '80px' });
      el.fx.querySelectorAll('.star').forEach(s => s.animate([{ opacity: 1 }, { opacity: .1 }], { duration: 600, fill: 'forwards' }));
      await go(c, [{ transform: 'translateX(0)' }, { transform: `translateX(${W() * .55}px)` }], 1000, { easing: 'ease-out' });
      baseFail(); anim(el.card, 'shake', 450);
    },
  },
  broom: {
    enter: baseEnter, load: spinLoad,
    success: async () => {
      const y = pos(el.card).y;
      const b = spawn('🧹', 'emoji', { left: '-90px', top: y - 10 + 'px', fontSize: '72px' });
      const dust = setInterval(() => { const q = pos(b); const d = spawn('', 'puff', { left: q.x - 30 + 'px', top: q.y + 24 + 'px' }); d.animate([{ transform: 'scale(.4)', opacity: .7 }, { transform: 'scale(1.8) translate(-14px, -10px)', opacity: 0 }], { duration: 600, fill: 'forwards' }); }, 50);
      b.animate([{ rotate: '-10deg' }, { rotate: '10deg' }], { duration: 160, iterations: 8, direction: 'alternate' });
      try {
        const sweep = go(b, [{ left: '-90px' }, { left: W() + 40 + 'px' }], 1100);
        await wait(380); go(el.login, [{ transform: 'translateX(0) rotate(0)' }, { transform: `translateX(${W()}px) rotate(12deg)`, opacity: 0 }], 600, { easing: 'ease-in' }).catch(() => {});
        await sweep;
      } finally { clearInterval(dust); }
      finish('fadeIn', 400);
    },
    fail: async () => {
      const p = pos(el.pw);
      const b = spawn('🧹', 'emoji', { left: p.x - p.w / 2 - 60 + 'px', top: p.y - 40 + 'px', fontSize: '52px' });
      b.animate([{ rotate: '-10deg' }, { rotate: '10deg' }], { duration: 140, iterations: 6, direction: 'alternate' });
      const sweep = go(b, [{ transform: 'translateX(0)' }, { transform: `translateX(${p.w + 80}px)`, opacity: 0 }], 800);
      await wait(380); HOOKS.clearPassword();
      await sweep; baseFail(); el.msg.textContent = 'Swept that one away. Try your password again.';
    },
  },
  rain: {
    enter: baseEnter, load: spinLoad,
    success: async () => {
      const icons = ['🧹', '🧺', '🍽️', '🐱', '🛏️', '🦷', '📚', '🧽', '✨', '⭐', '🪴', '🐶'];
      for (let i = 0; i < 30; i++) {
        const e = spawn(icons[i % icons.length], 'emoji', { left: rnd(-10, W() - 20) + 'px', top: '-50px', fontSize: rnd(22, 38) + 'px' });
        e.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(${H() + 100}px) rotate(${rnd(-260, 260)}deg)` }], { duration: D(rnd(1100, 1900)), delay: D(rnd(0, 700)), easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' });
      }
      await wait(500); fadeLogin(500); await wait(700); finish('fadeIn', 500);
    },
    fail: async () => {
      for (let i = 0; i < 7; i++) {
        const e = spawn('💧', 'emoji', { left: rnd(W() * .15, W() * .85) + 'px', top: '-40px', fontSize: '24px' });
        e.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${H() * .6}px)`, opacity: 0 }], { duration: D(rnd(1300, 1800)), delay: D(rnd(0, 500)), easing: 'ease-in', fill: 'forwards' });
      }
      await wait(600); baseFail(); anim(el.card, 'shake', 450);
    },
  },
  flap: {
    enter: baseEnter,
    load: async () => {
      el.formArea.classList.add('hidden'); el.altArea.classList.remove('hidden');
      const row = n => `<div class="flaprow">${'<span class="flap"> </span>'.repeat(n)}</div>`;
      el.altArea.innerHTML = `<div class="flipboard">${row(7)}${row(Math.max(4, Math.min(7, (HOOKS.name().replace(/[^a-z]/gi, '') || 'BACK').length)))}</div>`;
      const tiles = [...el.altArea.querySelectorAll('.flap')], L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      for (let i = 0; i < 8; i++) { tiles.forEach(t => t.textContent = L[Math.floor(Math.random() * 26)]); await wait(90); }
    },
    success: async () => { await settle(['WELCOME', HOOKS.name().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 7) || 'BACK']); await wait(900); fadeLogin(300); await wait(300); finish(); },
    fail: async () => {
      await settle(['TRY', 'AGAIN'], true); await wait(1100);
      el.altArea.classList.add('hidden'); el.formArea.classList.remove('hidden'); anim(el.formArea, 'fadeIn', 250); baseFail();
    },
  },
});
async function settle(words, bad) {
  const rows = [...el.altArea.querySelectorAll('.flaprow')], L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < rows.length; r++) {
    const tiles = [...rows[r].children], word = words[r].padEnd(tiles.length, ' ');
    for (let i = 0; i < tiles.length; i++) {
      for (let k = 0; k < 3; k++) { tiles[i].textContent = L[Math.floor(Math.random() * 26)]; await wait(35); }
      tiles[i].textContent = word[i]; if (bad && word[i] !== ' ') tiles[i].classList.add('bad');
      tiles[i].animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: D(160) });
    }
  }
}

/* ---------- scenes and boards ---------- */
function setScene(bg, light) {
  el.sky.className = 'sky'; el.sky.style.background = bg;
  if (light) { el.brand.style.color = '#fff'; el.reg.style.color = '#dbe4ff'; }
}
function loop(node, frames, ms, opts = {}) { return node.animate(frames, { duration: D(ms), iterations: Infinity, ...opts }); }
const toDay = async () => { el.sky.style.background = 'linear-gradient(#ffe7b8, var(--bg) 70%)'; el.fx.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D(800), fill: 'forwards' }); fadeLogin(500); await wait(700); el.sky.style.background = 'var(--bg)'; finish('fadeIn', 500); };
const restoreForm = () => { el.altArea.classList.add('hidden'); el.formArea.classList.remove('hidden'); anim(el.formArea, 'fadeIn', 250); baseFail(); };
const showAlt = html => { el.formArea.classList.add('hidden'); el.altArea.classList.remove('hidden'); el.altArea.innerHTML = html; anim(el.altArea, 'fadeIn', 250); };

Object.assign(FLOWS, {
  /* ===== scenes ===== */
  ocean: {
    enter: async () => {
      setScene('linear-gradient(#0b3d5c, #0a5e7a 60%, #1b8aa0)', true);
      for (let i = 0; i < 18; i++) { const s = rnd(5, 14); const b = spawn('', 'bubble', { width: s + 'px', height: s + 'px', left: rnd(0, W()) + 'px', top: H() + 'px' }); loop(b, [{ transform: 'translate(0,0)' }, { transform: `translate(${rnd(-20, 20)}px, ${-H() - 40}px)` }], rnd(4000, 8000), { delay: rnd(0, 4000) }); }
      for (let i = 0; i < 4; i++) { const w = spawn('🌿', 'emoji', { left: rnd(0, W() - 40) + 'px', top: H() - 56 + 'px', fontSize: rnd(40, 56) + 'px', transformOrigin: '50% 100%' }); loop(w, [{ rotate: '-8deg' }, { rotate: '8deg' }], rnd(1800, 2600), { direction: 'alternate', easing: 'ease-in-out' }); }
      const f = spawn('🐠', 'emoji', { left: '-50px', top: H() * .16 + 'px', fontSize: '34px', transform: 'scaleX(-1)' }); f.id = 'fish';
      loop(f, [{ translate: '0 0' }, { translate: `${(W() + 100) / 2}px 14px` }, { translate: `${W() + 100}px 0` }], 7000);
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      for (let i = 0; i < 30; i++) { const s = rnd(10, 40); const b = spawn('', 'bubble', { width: s + 'px', height: s + 'px', left: rnd(0, W()) + 'px', top: H() + 'px' }); b.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-H() - 60}px)` }], { duration: D(rnd(700, 1300)), delay: D(rnd(0, 300)), easing: 'ease-in', fill: 'forwards' }); }
      el.sky.style.background = 'linear-gradient(#7fd3e6, #bfe9f2 60%, var(--bg))';
      await wait(500); await toDay();
    },
    fail: async () => {
      const p = pos(el.card); const pf = spawn('🐡', 'emoji', { left: W() + 10 + 'px', top: p.y - p.h / 2 - 50 + 'px', fontSize: '40px' });
      el.sky.style.background = 'linear-gradient(#082b40, #08465a 60%, #126779)';
      await go(pf, [{ transform: 'translateX(0)' }, { transform: `translateX(${-W() * .6}px)` }], 700, { easing: 'ease-out' });
      await go(pf, [{ transform: `translateX(${-W() * .6}px) scale(1)` }, { transform: `translateX(${-W() * .6}px) scale(1.9)` }], 300, { easing: 'cubic-bezier(.3,1.6,.6,1)' });
      baseFail(); anim(el.card, 'shake', 450);
    },
  },
  aurora: {
    enter: async () => {
      setScene('linear-gradient(#050d1f, #0b1d38 70%, #132c4f)', true);
      for (let i = 0; i < 30; i++) { const s = spawn('', 'star', { left: rnd(0, W()) + 'px', top: rnd(0, H() * .6) + 'px', width: '2px', height: '2px' }); loop(s, [{ opacity: .2 }, { opacity: 1 }, { opacity: .2 }], rnd(1200, 2600), { delay: rnd(0, 800) }); }
      [['#34d399', .08], ['#22d3ee', .16], ['#a78bfa', .24]].forEach(([c, t], i) => {
        const r = spawn('', 'ribbon', { top: H() * t + 'px', background: `linear-gradient(90deg, transparent, ${c}, transparent)` }); r.dataset.ribbon = i;
        loop(r, [{ transform: 'translateX(-10%) skewY(-6deg) scaleY(1)', opacity: .45 }, { transform: 'translateX(10%) skewY(6deg) scaleY(1.6)', opacity: .8 }], rnd(3000, 4500), { direction: 'alternate', easing: 'ease-in-out', delay: i * 400 });
      });
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      el.fx.querySelectorAll('.ribbon').forEach((r, i) => r.animate([{ filter: 'blur(18px) brightness(1)' }, { filter: 'blur(10px) brightness(2.2)' }], { duration: D(700), delay: D(i * 120), fill: 'forwards' }));
      await wait(800); await toDay();
    },
    fail: async () => {
      el.fx.querySelectorAll('.ribbon').forEach(r => r.animate([{ filter: 'blur(18px) grayscale(0)' }, { filter: 'blur(22px) grayscale(1)', opacity: .15 }], { duration: D(800), fill: 'forwards' }));
      for (let i = 0; i < 18; i++) { const f = spawn('❄', 'snow', { left: rnd(0, W()) + 'px', top: '-20px', fontSize: rnd(10, 18) + 'px' }); f.animate([{ transform: 'translateY(0)' }, { transform: `translate(${rnd(-30, 30)}px, ${H() * .7}px)`, opacity: 0 }], { duration: D(rnd(1600, 2600)), delay: D(rnd(0, 600)), fill: 'forwards' }); }
      await wait(500); baseFail(); anim(el.card, 'shake', 450);
    },
  },
  snow: {
    enter: async () => {
      setScene('linear-gradient(#c9d6e6, #e8eef5 60%, #f4f6f9)');
      for (let i = 0; i < 45; i++) { const f = spawn('❄', 'snow', { left: rnd(-20, W()) + 'px', top: '-20px', fontSize: rnd(9, 20) + 'px', color: '#fff' }); loop(f, [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${rnd(-50, 50)}px, ${H() + 40}px) rotate(${rnd(-180, 180)}deg)` }], rnd(4000, 9000), { delay: -rnd(0, 9000) }); }
      spawn('', 'drift', {});
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      const sun = spawn('☀️', 'emoji', { left: W() - 90 + 'px', top: H() + 'px', fontSize: '64px' });
      await go(sun, [{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(${-H() * .82}px) rotate(90deg)` }], 900, { easing: 'ease-out' });
      el.fx.querySelectorAll('.snow, .drift').forEach(f => { f.getAnimations().forEach(a => a.pause()); f.animate([{ opacity: 1 }, { opacity: 0, transform: f.style.transform + ' scale(.2)' }], { duration: D(600), fill: 'forwards' }); });
      await wait(400); await toDay();
    },
    fail: async () => {
      for (let i = 0; i < 40; i++) { const f = spawn('❄', 'snow', { left: '-30px', top: rnd(0, H()) + 'px', fontSize: rnd(10, 22) + 'px', color: '#fff' }); f.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${W() + 60}px, ${rnd(-40, 80)}px) rotate(360deg)` }], { duration: D(rnd(500, 900)), delay: D(rnd(0, 500)), fill: 'forwards' }); }
      el.login.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(14px) rotate(1deg)' }, { transform: 'translateX(0)' }], { duration: D(500), iterations: 2 });
      await wait(900); baseFail();
    },
  },
  space: {
    enter: async () => {
      setScene('radial-gradient(circle at 70% 20%, #1c1f4a, #07081a 60%)', true);
      for (let i = 0; i < 50; i++) { const s = spawn('', 'star', { left: rnd(0, W()) + 'px', top: rnd(0, H()) + 'px', width: rnd(1, 2.5) + 'px', height: rnd(1, 2.5) + 'px' }); loop(s, [{ opacity: .3 }, { opacity: 1 }, { opacity: .3 }], rnd(1500, 3000), { delay: rnd(0, 1000) }); }
      const pl = spawn('🪐', 'emoji', { left: W() - 110 + 'px', top: H() * .06 + 'px', fontSize: '80px' }); pl.id = 'planet';
      loop(pl, [{ transform: 'translateY(0) rotate(-6deg)' }, { transform: 'translateY(10px) rotate(4deg)' }], 3200, { direction: 'alternate', easing: 'ease-in-out' });
      const orbit = spawn('<i class="moon"></i>', 'orbit', { left: W() - 70 + 'px', top: H() * .06 + 40 + 'px' });
      loop(orbit, [{ rotate: '0deg' }, { rotate: '360deg' }], 4000, { easing: 'linear' });
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      el.fx.querySelectorAll('.star, #planet, .orbit').forEach(n => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D(300), fill: 'forwards' }));
      const cx = W() / 2, cy = H() / 2;
      for (let i = 0; i < 70; i++) {
        const a = rnd(0, Math.PI * 2), d0 = rnd(10, 60), d1 = Math.max(W(), H());
        const s = spawn('', 'streak', { left: cx + 'px', top: cy + 'px', rotate: a + 'rad' });
        s.animate([{ transform: `translateX(${d0}px) scaleX(.05)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: `translateX(${d1}px) scaleX(1)`, opacity: 0 }], { duration: D(rnd(500, 900)), delay: D(rnd(0, 400)), easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' });
      }
      el.login.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.2)', opacity: 0 }], { duration: D(700), easing: 'ease-in', fill: 'forwards' });
      await wait(900);
      spawn('', 'flash', {}).animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: D(500), fill: 'forwards' });
      el.sky.style.background = 'var(--bg)'; await wait(150); finish('popIn', 450);
    },
    fail: async () => {
      const c = spawn('☄️', 'emoji', { left: '-60px', top: H() * .1 + 'px', fontSize: '40px' });
      go(c, [{ transform: 'translate(0,0)' }, { transform: `translate(${W() + 120}px, ${H() * .35}px)` }], 900, { easing: 'ease-in' }).catch(() => {});
      await wait(450); $('#planet').animate([{ rotate: '0deg' }, { rotate: '-25deg' }, { rotate: '18deg' }, { rotate: '-8deg' }, { rotate: '0deg' }], { duration: D(700) });
      baseFail(); anim(el.card, 'shake', 450);
    },
  },

  /* ===== boards ===== */
  led: {
    enter: baseEnter,
    load: async () => {
      showAlt('<div class="led"><div class="led-track" id="ledTrack">SIGNING IN · · · SIGNING IN · · ·</div></div>');
      $('#ledTrack').animate([{ transform: 'translateX(40%)' }, { transform: 'translateX(-100%)' }], { duration: D(2600), iterations: Infinity, easing: 'linear' });
      await wait(1400);
    },
    success: async () => {
      const t = $('#ledTrack'); t.getAnimations().forEach(a => a.cancel()); t.textContent = `★ WELCOME ${HOOKS.name().toUpperCase()} ★`;
      await go(t, [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], 1100, { easing: 'cubic-bezier(.2,.8,.2,1)' });
      await go(t, [{ opacity: 1 }, { opacity: .15 }, { opacity: 1 }], 260, { iterations: 3 });
      fadeLogin(300); await wait(300); finish();
    },
    fail: async () => {
      const t = $('#ledTrack'); t.getAnimations().forEach(a => a.cancel()); t.textContent = 'TRY AGAIN'; t.classList.add('bad'); t.style.transform = 'none';
      await go(t, [{ opacity: 1 }, { opacity: .1 }, { opacity: 1 }], 300, { iterations: 3 });
      await wait(300); restoreForm();
    },
  },
  slots: {
    enter: baseEnter,
    load: async () => {
      const SYM = ['🧹', '🧺', '🍽️', '⭐', '🐱', '✅'];
      const strip = () => `<div class="strip">${[...SYM, ...SYM, ...SYM].map(s => `<span>${s}</span>`).join('')}</div>`;
      showAlt(`<div class="slots"><div class="reels"><div class="reel">${strip()}</div><div class="reel">${strip()}</div><div class="reel">${strip()}</div></div><div class="slot-lbl" id="slotLbl">Spinning…</div></div>`);
      el.altArea.querySelectorAll('.strip').forEach((s, i) => s.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-384px)' }], { duration: D(380 + i * 60), iterations: Infinity, easing: 'linear' }));
      await wait(1200);
    },
    success: async () => {
      const strips = [...el.altArea.querySelectorAll('.strip')];
      for (const s of strips) { s.getAnimations().forEach(a => a.cancel()); await go(s, [{ transform: 'translateY(-500px)' }, { transform: 'translateY(-704px)' }], 420, { easing: 'cubic-bezier(.2,1.4,.4,1)' }); await wait(120); }
      $('#slotLbl').textContent = `Jackpot! Welcome, ${HOOKS.name()}`; const p = pos(el.altArea); burst(p.x, p.y, 30, THEME(), 150);
      await wait(1100); fadeLogin(300); await wait(300); finish();
    },
    fail: async () => {
      const strips = [...el.altArea.querySelectorAll('.strip')], stops = [-384, -704, -448];
      for (let i = 0; i < 3; i++) { strips[i].getAnimations().forEach(a => a.cancel()); await go(strips[i], [{ transform: `translateY(${stops[i] + 200}px)` }, { transform: `translateY(${stops[i]}px)` }], 420, { easing: 'cubic-bezier(.2,1.4,.4,1)' }); await wait(120); }
      $('#slotLbl').textContent = 'So close. Try again'; $('#slotLbl').style.color = 'var(--off)';
      await wait(1000); restoreForm();
    },
  },
  typewriter: {
    enter: baseEnter,
    load: async () => { showAlt('<div class="paper"><div class="typed" id="typed"></div></div>'); await typeOut('Signing in', 60); for (let i = 0; i < 3; i++) { await typeOut('.', 220); } },
    success: async () => {
      $('#typed').innerHTML = ''; await typeOut(`Dear ${HOOKS.name()},\nWelcome back!`, 65);
      const bell = spawn('🔔', 'emoji', { left: pos(el.altArea).x + 90 + 'px', top: pos(el.altArea).y - 50 + 'px', fontSize: '30px' });
      bell.animate([{ rotate: '-25deg' }, { rotate: '25deg' }], { duration: D(120), iterations: 6, direction: 'alternate' });
      await wait(700);
      await go(el.card, [{ transform: 'translateY(0)' }, { transform: `translateY(${-H()}px)` }], 600, { easing: 'cubic-bezier(.6,0,.9,.4)' });
      bell.remove(); fadeLogin(200); finish('fadeIn', 300);
    },
    fail: async () => {
      $('#typed').innerHTML = ''; await typeOut('Password: ', 55);
      const t = $('#typed'); const bad = document.createElement('s'); t.appendChild(bad);
      for (const ch of 'XXXXXX') { bad.textContent += ch; await wait(90); }
      await typeOut('\nTry again.', 70); await wait(800); restoreForm();
    },
  },
  safe: {
    enter: baseEnter,
    load: async () => {
      showAlt('<div class="safe"><div class="dial" id="dial"><i></i></div><div class="safe-lbl" id="safeLbl">Cracking the code…</div></div>');
      const d = $('#dial');
      for (const [deg, ms] of [[-270, 700], [-90, 500], [-200, 450]]) { await go(d, [{ rotate: getComputedStyle(d).rotate === 'none' ? '0deg' : getComputedStyle(d).rotate }, { rotate: deg + 'deg' }], ms, { easing: 'cubic-bezier(.3,0,.2,1)' }); click(); }
    },
    success: async () => {
      $('#safeLbl').textContent = 'Unlocked!'; await wait(250);
      el.card.style.transformOrigin = 'left center';
      await go(el.card, [{ transform: 'perspective(800px) rotateY(0)' }, { transform: 'perspective(800px) rotateY(-105deg)', opacity: .9 }], 750, { easing: 'cubic-bezier(.5,0,.3,1)' });
      fadeLogin(250); await wait(200); finish('popIn', 400);
    },
    fail: async () => {
      $('#safeLbl').textContent = 'Locked. Wrong code'; $('#safeLbl').style.color = 'var(--off)';
      await go($('#dial'), [{ translate: '0 0' }, { translate: '-5px 0' }, { translate: '5px 0' }, { translate: '-3px 0' }, { translate: '0 0' }], 400);
      spawn('🔒', 'emoji', { left: pos(el.altArea).x - 16 + 'px', top: pos(el.altArea).y - 70 + 'px', fontSize: '32px' }).animate([{ transform: 'scale(0)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: D(400), fill: 'forwards' });
      await wait(900); restoreForm();
    },
  },
});
async function typeOut(text, ms) {
  const t = $('#typed');
  for (const ch of text) {
    if (ch === '\n') t.appendChild(document.createElement('br'));
    else { const s = document.createElement('span'); s.textContent = ch; s.style.display = 'inline-block'; s.style.transform = `translateY(${rnd(-1.5, 1.5)}px) rotate(${rnd(-3, 3)}deg)`; if (ch === ' ') s.style.width = '.5em'; t.appendChild(s); }
    await wait(ms + rnd(-20, 30));
  }
}
function click() {
  const p = pos($('#dial')); const c = spawn('click', 'clicktxt', { left: p.x + 40 + 'px', top: p.y - 40 + 'px' });
  c.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: D(500), fill: 'forwards' });
}

/* ---------- 5 replacement scenes and boards ---------- */
Object.assign(FLOWS, {
  storm: {
    enter: async () => {
      setScene('linear-gradient(#4b5563, #6b7280 55%, #9ca3af)', true);
      for (let i = 0; i < 3; i++) { const c = spawn('☁️', 'emoji cloud', { left: (i * W() / 3) - 30 + 'px', top: -10 + i * 18 + 'px', fontSize: '110px' }); c.dataset.i = i; loop(c, [{ translate: '0 0' }, { translate: '20px 0' }], rnd(3000, 4500), { direction: 'alternate', easing: 'ease-in-out' }); }
      for (let i = 0; i < 60; i++) { const d = spawn('', 'drop', { left: rnd(0, W()) + 'px', top: '-30px' }); loop(d, [{ transform: 'translate(0,0) rotate(12deg)' }, { transform: `translate(${-H() * .2}px, ${H() + 40}px) rotate(12deg)` }], rnd(600, 1000), { delay: -rnd(0, 1000), easing: 'linear' }); }
      for (let i = 0; i < 4; i++) { const r = spawn('', 'ripple2', { left: rnd(20, W() - 60) + 'px', top: H() - rnd(20, 60) + 'px' }); loop(r, [{ transform: 'scale(.2)', opacity: .8 }, { transform: 'scale(1.6)', opacity: 0 }], rnd(900, 1400), { delay: rnd(0, 900) }); }
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      el.fx.querySelectorAll('.drop, .ripple2').forEach(d => d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D(500), fill: 'forwards' }));
      el.fx.querySelectorAll('.cloud').forEach(c => c.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${c.dataset.i < 1 ? -W() : W()}px)` }], { duration: D(1000), easing: 'ease-in', fill: 'forwards' }));
      el.sky.style.background = 'linear-gradient(#9fd3f5, #dff1fb 60%, var(--bg))'; el.brand.style.color = ''; el.reg.style.color = '';
      const sun = spawn('☀️', 'emoji', { left: W() / 2 - 32 + 'px', top: '40px', fontSize: '64px' });
      sun.animate([{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'scale(1) rotate(0)' }], { duration: D(700), easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' });
      const bow = spawn('', 'arc', { left: W() / 2 - 150 + 'px', top: '70px' });
      bow.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: D(900), delay: D(300), fill: 'forwards' });
      await wait(1300); await toDay();
    },
    fail: async () => {
      const f = spawn('', 'flash', {}); f.animate([{ opacity: 0 }, { opacity: .9, offset: .1 }, { opacity: 0, offset: .25 }, { opacity: .7, offset: .35 }, { opacity: 0 }], { duration: D(700), fill: 'forwards' });
      const b = spawn('⚡', 'emoji', { left: W() * .6 + 'px', top: '40px', fontSize: '70px' }); b.animate([{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 0 }], { duration: D(700), fill: 'forwards' });
      await wait(200); baseFail(); anim(el.card, 'shake', 450);
    },
  },
  campfire: {
    enter: async () => {
      setScene('linear-gradient(#0b1020, #1a1630 65%, #2a1d22)', true);
      for (let i = 0; i < 25; i++) { const s = spawn('', 'star', { left: rnd(0, W()) + 'px', top: rnd(0, H() * .45) + 'px', width: '2px', height: '2px' }); loop(s, [{ opacity: .2 }, { opacity: .9 }, { opacity: .2 }], rnd(1500, 3000), { delay: rnd(0, 1000) }); }
      const fire = spawn('🔥', 'emoji', { left: W() / 2 - 34 + 'px', top: H() - 92 + 'px', fontSize: '68px', transformOrigin: '50% 100%' }); fire.id = 'fire';
      loop(fire, [{ transform: 'scale(1,1)' }, { transform: 'scale(.94,1.08)' }, { transform: 'scale(1.04,.95)' }, { transform: 'scale(1,1)' }], 700, { easing: 'ease-in-out' });
      spawn('🪵', 'emoji', { left: W() / 2 - 26 + 'px', top: H() - 40 + 'px', fontSize: '44px' });
      spawn('', 'glow', { left: W() / 2 - 120 + 'px', top: H() - 190 + 'px' });
      for (let i = 0; i < 14; i++) { const f = spawn('', 'firefly', { left: rnd(0, W()) + 'px', top: rnd(H() * .35, H() * .9) + 'px' }); f.classList.add('ff'); loop(f, [{ translate: '0 0', opacity: .2 }, { translate: `${rnd(-40, 40)}px ${rnd(-40, 40)}px`, opacity: 1 }, { translate: `${rnd(-40, 40)}px ${rnd(-40, 40)}px`, opacity: .3 }], rnd(2500, 4500), { direction: 'alternate', easing: 'ease-in-out' }); }
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      el.fx.querySelectorAll('.ff').forEach((f, i) => { const a = i / 14 * Math.PI * 2; f.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${Math.cos(a) * 60 + (W() / 2 - parseFloat(f.style.left))}px, ${-H() * .9}px)`, opacity: 0 }], { duration: D(1300), delay: D(i * 40), easing: 'ease-in', fill: 'forwards' }); });
      $('#fire').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.6,1.9)' }], { duration: D(600), easing: 'ease-out', fill: 'forwards' });
      await wait(1000); await toDay();
    },
    fail: async () => {
      const fire = $('#fire'), p = pos(fire);
      fire.getAnimations().forEach(a => a.cancel()); fire.animate([{ transform: 'scale(1)' }, { transform: 'scale(.2)', opacity: 0 }], { duration: D(400), fill: 'forwards' });
      for (let i = 0; i < 8; i++) { const s = spawn('', 'puff smoke', { left: p.x - 9 + 'px', top: p.y - 20 + 'px' }); s.animate([{ transform: 'translate(0,0) scale(.6)', opacity: .7 }, { transform: `translate(${rnd(-30, 30)}px, ${-rnd(120, 220)}px) scale(${rnd(2.5, 4)})`, opacity: 0 }], { duration: D(rnd(1200, 1800)), delay: D(i * 90), fill: 'forwards' }); }
      el.fx.querySelectorAll('.glow').forEach(g => g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D(500), fill: 'forwards' }));
      await wait(500); baseFail(); anim(el.card, 'shake', 450);
    },
  },
  autumn: {
    enter: async () => {
      setScene('linear-gradient(#f7d9a8, #f3e5cc 60%, var(--bg))');
      const L = ['🍂', '🍁', '🍂', '🍃'];
      for (let i = 0; i < 26; i++) { const f = spawn(L[i % 4], 'emoji leaf', { left: rnd(-20, W()) + 'px', top: '-40px', fontSize: rnd(18, 32) + 'px' }); loop(f, [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${rnd(-30, 30)}px, ${H() * .5}px) rotate(${rnd(90, 200)}deg)` }, { transform: `translate(${rnd(-60, 60)}px, ${H() + 40}px) rotate(${rnd(200, 400)}deg)` }], rnd(5000, 9000), { delay: -rnd(0, 9000), easing: 'ease-in-out' }); }
      el.login.classList.add('stagger'); await wait(500);
    },
    load: spinLoad,
    success: async () => {
      const cx = W() / 2, cy = H() / 2;
      el.fx.querySelectorAll('.leaf').forEach((f, i) => { f.getAnimations().forEach(a => a.pause()); const a = i / 26 * Math.PI * 4; f.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${Math.cos(a) * 80}px ${Math.sin(a) * 80}px`, rotate: '360deg', offset: .5 }, { translate: `${W() + 100}px ${-H() * .4}px`, rotate: '900deg' }], { duration: D(1300), delay: D(i * 25), easing: 'ease-in', fill: 'forwards' }); });
      await wait(400); go(el.login, [{ transform: 'rotate(0) translateX(0)' }, { transform: `rotate(10deg) translateX(${W()}px)`, opacity: 0 }], 800, { easing: 'ease-in' }).catch(() => {});
      await wait(900); el.sky.style.background = 'var(--bg)'; finish('fadeIn', 400);
    },
    fail: async () => {
      const p = pos(el.card), L = ['🍂', '🍁', '🍃'];
      for (let i = 0; i < 14; i++) { const x = p.x - p.w / 2 + rnd(10, p.w - 30); const f = spawn(L[i % 3], 'emoji', { left: x + 'px', top: '-40px', fontSize: rnd(20, 30) + 'px' }); f.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(${p.y - p.h / 2 + rnd(-10, 30)}px) rotate(${rnd(-120, 120)}deg)` }], { duration: D(rnd(700, 1100)), delay: D(i * 50), easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }); }
      await wait(1100); baseFail(); anim(el.card, 'shake', 450);
    },
  },
  tiles: {
    enter: baseEnter,
    load: async () => { showAlt('<div class="tiles" id="tileRack"></div><div class="slot-lbl" id="tileLbl" style="text-align:center">Shuffling…</div>'); const r = $('#tileRack'); for (let i = 0; i < 7; i++) { const t = document.createElement('span'); t.className = 'tile blank'; r.appendChild(t); r.lastChild.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${rnd(-12, 12)}deg)` }], { duration: D(200), iterations: 6, direction: 'alternate' }); } await wait(1200); },
    success: async () => {
      const r = $('#tileRack'); r.innerHTML = ''; $('#tileLbl').textContent = '';
      const pts = { W: 4, E: 1, L: 1, C: 3, O: 1, M: 3, K: 5, A: 1, I: 1, Y: 4 };
      for (const word of ['WELCOME', HOOKS.name().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) || 'BACK']) {
        const row = document.createElement('div'); row.className = 'tilerow'; r.appendChild(row);
        for (const ch of word) { const t = document.createElement('span'); t.className = 'tile'; t.innerHTML = `${ch}<sub>${pts[ch] || 1}</sub>`; row.appendChild(t); await go(t, [{ transform: 'translateY(-120px) rotate(-20deg)', opacity: 0 }, { transform: 'translateY(6px) rotate(3deg)', opacity: 1, offset: .7 }, { transform: 'translateY(0) rotate(0)' }], 260, { easing: 'ease-out' }); }
      }
      $('#tileLbl').textContent = '42 points. Welcome back!'; await wait(1000); fadeLogin(300); await wait(300); finish();
    },
    fail: async () => {
      const r = $('#tileRack'); r.innerHTML = '';
      const row = document.createElement('div'); row.className = 'tilerow'; r.appendChild(row);
      for (const ch of 'OOPS') { const t = document.createElement('span'); t.className = 'tile'; t.innerHTML = `${ch}<sub>1</sub>`; row.appendChild(t); await go(t, [{ transform: 'translateY(-100px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], 200, { easing: 'ease-out' }); }
      await wait(400);
      [...row.children].forEach((t, i) => t.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${rnd(-60, 60)}px, ${H() * .6}px) rotate(${rnd(-200, 200)}deg)`, opacity: 0 }], { duration: D(800), delay: D(i * 80), easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' }));
      $('#tileLbl').textContent = 'Not a valid word. Try again'; $('#tileLbl').style.color = 'var(--off)';
      await wait(1200); restoreForm();
    },
  },
  neon: {
    enter: baseEnter,
    load: async () => {
      showAlt(`<div class="neonwall"><div class="neon" id="neon">WELCOME<br><span>${HOOKS.name()}</span></div></div>`);
      const n = $('#neon'); n.classList.add('off'); await wait(500);
      for (const ms of [80, 60, 120, 50, 200]) { n.classList.toggle('off'); await wait(ms); }
      n.classList.add('off'); await wait(300);
    },
    success: async () => {
      const n = $('#neon');
      for (const ms of [90, 70, 60, 140]) { n.classList.toggle('off'); await wait(ms); }
      n.classList.remove('off'); n.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.4)' }, { filter: 'brightness(1)' }], { duration: D(600), iterations: 2 });
      await wait(1300); fadeLogin(300); await wait(300); finish();
    },
    fail: async () => {
      const n = $('#neon'); n.classList.remove('off'); n.innerHTML = 'TRY<br><span>again</span>'; n.classList.add('bad');
      for (const ms of [120, 60, 90, 40, 160, 50, 260]) { n.classList.toggle('off'); await wait(ms); }
      n.classList.add('off'); await wait(400); restoreForm();
    },
  },
});


let flowId = null;
function choose(id) {
  const ids = OPTIONS.map(o => o.id);
  let last = null; try { last = localStorage.getItem('mc-login-anim'); } catch (e) {}
  flowId = id && ids.includes(id) ? id : (ids.filter(x => x !== last)[Math.floor(Math.random() * (ids.length - 1))] || ids[0]);
  try { localStorage.setItem('mc-login-anim', flowId); } catch (e) {}
  cur = OPTIONS.find(o => o.id === flowId);
  return cur;
}
const step = async fn => { try { await fn(); return true; } catch (e) { if (e === 'cancelled') return false; throw e; } };
return {
  options: OPTIONS,
  choose,
  get current() { return cur; },
  reset,
  enter: () => step(() => FLOWS[flowId].enter()),
  load: () => step(() => FLOWS[flowId].load()),
  success: () => step(() => FLOWS[flowId].success()),
  fail: () => step(() => FLOWS[flowId].fail()),
  stop: () => { runId++; },
};
}
