// 결정적(deterministic) 애니메이션 런타임: window.seek(t) 가 t초 시점의 화면을 그린다.
(function () {
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const out3 = (x) => 1 - Math.pow(1 - x, 3);
  const back = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const scenes = [...document.querySelectorAll('.scene')].map((el) => ({ el, s: +el.dataset.s, e: +el.dataset.e }));
  const anims = [...document.querySelectorAll('.a')].map((el) => ({
    el, tin: +el.dataset.in, d: +(el.dataset.dur || 0.5), fx: el.dataset.fx || 'up',
    on: el.dataset.on !== undefined ? +el.dataset.on : null, onc: el.dataset.onclass || 'on',
    w: +(el.dataset.w || 0), to: +(el.dataset.to || 0), len: +(el.dataset.len || 0),
  }));
  const typed = [...document.querySelectorAll('.typed')].map((el) => ({ el, tin: +el.dataset.in, cps: +el.dataset.cps, txt: el.dataset.txt, last: -1 }));
  const offs = [...document.querySelectorAll('[data-off]')].filter((el) => !el.classList.contains('a')).map((el) => ({ el, off: +el.dataset.off }));
  const orbits = [...document.querySelectorAll('.orbit')].map((el) => ({
    el, t0: +el.dataset.t0, cx: +el.dataset.cx, cy: +el.dataset.cy, r: +el.dataset.r, sp: +el.dataset.speed,
    nodes: [...el.parentElement.querySelectorAll('.lnode')].map((n) => ({ n, ang: +n.dataset.ang })),
  }));
  const b1 = document.querySelector('.b1'), b2 = document.querySelector('.b2');
  const prog = document.querySelector('#prog i');
  const cap = document.getElementById('cap');
  let capIdx = -2, capWords = [];

  function setCap(t) {
    let idx = -1;
    for (let i = 0; i < CAPS.length; i++) { if (t >= CAPS[i].s - 0.05 && t < CAPS[i].e + 0.12) { idx = i; break; } }
    if (idx !== capIdx) {
      capIdx = idx;
      if (idx < 0) { cap.innerHTML = ''; capWords = []; }
      else {
        const box = document.createElement('div'); box.className = 'box';
        capWords = CAPS[idx].w.map((w) => {
          const sp = document.createElement('span'); sp.className = 'w' + (w.em ? ' em' : ''); sp.textContent = w.w; box.appendChild(sp); return { sp, f: w.f };
        });
        cap.innerHTML = ''; cap.appendChild(box);
      }
    }
    if (idx >= 0) {
      const c = CAPS[idx];
      const f = clamp((t - c.s) / Math.max(0.1, (c.e - c.s) * 0.92));
      for (const w of capWords) w.sp.classList.toggle('s', w.f <= f + 0.02);
      const box = cap.firstChild; const p = out3(clamp((t - c.s + 0.05) / 0.18));
      box.style.opacity = p; box.style.transform = `translateY(${(1 - p) * 16}px)`;
    }
  }

  window.seek = function (t) {
    // background drift
    b1.style.transform = `translate(${-330 + 140 * Math.sin(t * 0.21)}px, ${-50 + 90 * Math.cos(t * 0.17)}px)`;
    b2.style.transform = `translate(${180 + 120 * Math.cos(t * 0.15)}px, ${780 + 110 * Math.sin(t * 0.19)}px)`;
    prog.style.width = (100 * clamp(t / TOTAL)) + '%';
    for (const s of scenes) {
      const vis = t >= s.s && t < s.e;
      s.el.style.display = vis ? 'flex' : 'none';
      if (!vis) continue;
      const pin = out3(clamp((t - s.s) / 0.38)), pout = clamp((s.e - t) / 0.26);
      s.el.style.opacity = Math.min(pin, pout);
      s.el.style.transform = `translateY(${(1 - pin) * 34 - (1 - pout) * 20}px)`;
    }
    for (const o of anims) {
      const p = clamp((t - o.tin) / o.d), st = o.el.style;
      if (o.on !== null) o.el.classList.toggle(o.onc, t >= o.on);
      if (t < o.tin) { st.opacity = 0; if (o.fx === 'bar') st.width = '0%'; continue; }
      const e = out3(p);
      switch (o.fx) {
        case 'up': st.opacity = e; st.transform = `translateY(${(1 - e) * 46}px)`; break;
        case 'left': st.opacity = e; st.transform = `translateX(${-(1 - e) * 70}px)`; break;
        case 'fade': st.opacity = e; break;
        case 'pop': st.opacity = clamp(p * 2.5); st.transform = `scale(${0.55 + 0.45 * back(p)})`; break;
        case 'stamp': st.opacity = clamp(p * 3); st.transform = `scale(${1.9 - 0.9 * out3(p)}) rotate(-6deg)`; break;
        case 'grow': st.opacity = 1; st.transform = `scaleY(${e})`; break;
        case 'bar': st.opacity = 1; st.width = (o.w * e) + '%'; break;
        case 'count': st.opacity = 1; o.el.textContent = Math.round(o.to * e) + '%'; break;
        case 'draw': st.opacity = 1; st.strokeDashoffset = o.len * (1 - e); break;
      }
    }
    for (const y of typed) {
      const n = t < y.tin ? 0 : Math.min(y.txt.length, Math.floor((t - y.tin) * y.cps));
      const typing = t >= y.tin && n < y.txt.length;
      const key = n * 2 + (typing ? 1 : 0);
      if (key !== y.last) {
        y.last = key; y.el.textContent = y.txt.slice(0, n);
        if (typing || (t >= y.tin - 0.6 && n === 0)) { const c = document.createElement('span'); c.className = 'cur'; y.el.appendChild(c); }
      }
    }
    for (const o of offs) {
      const blink = (Math.floor(t * 2.2) % 2) === 0 ? 1 : 0.15;
      o.el.style.opacity = t >= o.off ? 0 : blink;
    }
    for (const ob of orbits) {
      if (t < ob.t0) { ob.el.style.opacity = 0; ob.nodes.forEach((x) => x.n.classList.remove('hot')); continue; }
      const ang = -Math.PI / 2 + (t - ob.t0) * ob.sp;
      ob.el.style.opacity = out3(clamp((t - ob.t0) / 0.3));
      ob.el.style.left = (ob.cx + ob.r * Math.cos(ang)) + 'px';
      ob.el.style.top = (ob.cy + ob.r * Math.sin(ang)) + 'px';
      for (const x of ob.nodes) {
        let d = Math.abs(((ang - x.ang) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
        x.n.classList.toggle('hot', d < 0.42);
      }
    }
    setCap(t);
  };
  window.seek(0);
})();
