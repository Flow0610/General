# -*- coding: utf-8 -*-
"""쇼츠 빌더: 대본(episodes.py) + 나레이션(build/tts) → HTML 모션그래픽 → MP4.

사용법:
  python3 build.py --ep 1            # 1편만
  python3 build.py                   # 전체
  python3 build.py --ep 1 --preview  # 장면별 스틸 이미지만 (빠른 확인용)
"""
import argparse, html, json, math, os, re, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from episodes import EPISODES, SERIES  # noqa: E402
from narrate import line_texts, read_wav  # noqa: E402
import hashlib  # noqa: E402

SR = 44100
FPS = 30
W, H = 1080, 1920
VOICE, SPEED = 8, 1.12
LEAD, GAP, HOLD, END_HOLD = 0.45, 0.24, 0.75, 1.9
NEP = len(EPISODES)

# ───────────────────────── helpers ─────────────────────────

def esc(s):
    return html.escape(s, quote=False)


def hl(s):
    s = esc(s)
    s = s.replace("[[", "<em>").replace("]]", "</em>")
    return s.replace("\n", "<br>")


def plain(s):
    return s.replace("[[", "").replace("]]", "")


def A(cls, t, fx="up", inner="", dur=None, tag="div", attrs="", on=None, off=None):
    a = f' data-in="{t:.3f}" data-fx="{fx}"'
    if dur is not None:
        a += f' data-dur="{dur:.3f}"'
    if on is not None:
        a += f' data-on="{on:.3f}"'
    if off is not None:
        a += f' data-off="{off:.3f}"'
    return f'<{tag} class="a {cls}"{a} {attrs}>{inner}</{tag}>'


ICONS = {
    "chat": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    "search": '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    "image": '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    "mic": '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
    "code": '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    "check": '<polyline points="20 6 9 17 4 12"/>',
    "warn": '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    "x": '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    "arrow": '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
}


def icon(name, cls="ic"):
    return (f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" '
            f'stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>')


# ───────────────────────── templates ─────────────────────────
# 각 템플릿: (sc, ep, T, s0, sfx) -> html.  T(at) = 줄 기준 절대 시간, s0 = 장면 시작, sfx(t, kind)

def tpl_hook(sc, ep, T, s0, sfx):
    extra = f' · {sc["kicker_extra"]}' if sc.get("kicker_extra") else ""
    h = [A("kick", s0 + 0.0, "up", f'<i></i>{ep["id"]}편 · {esc(ep["tag"])}{esc(extra)}')]
    lines = sc["title"].split("\n")
    ttl = "".join(A("ln", s0 + 0.08 + 0.1 * i, "up", hl(l), dur=0.55) for i, l in enumerate(lines))
    h.append(f'<div class="ttl">{ttl}</div>')
    if sc.get("stamp"):
        ts = T(sc["stamp_at"]) + 0.05
        h.append(A("stamp", ts, "stamp", esc(sc["stamp"]), dur=0.32))
        sfx(ts, "thump")
    h.append(A("bignum", s0 + 0.1, "fade", f'{ep["id"]:02d}', dur=1.0))
    return "".join(h)


def tpl_split(sc, ep, T, s0, sfx):
    h = [A("h2", s0, "up", hl(sc["heading"]))]
    cards = []
    for side in ("left", "right"):
        c = sc[side]; t = T(c["at"]) + 0.05
        tag = f'<div class="tag">{esc(c["tag"])}</div>' if c.get("tag") else ""
        ic = icon(c.get("icon", "code" if side == "left" else "chat"), "si")
        cards.append(A(f"card {side}", t, "pop",
                       f'{tag}<div class="lab">{esc(c["label"])}</div>{ic}<div class="body">{hl(c["body"])}</div>',
                       on=t + 0.3 if side == "right" else None))
        sfx(t, "pop")
    h.append(f'<div class="split">{"".join(cards)}</div>')
    return "".join(h)


def tpl_steps(sc, ep, T, s0, sfx):
    h = [A("h2", s0, "up", hl(sc["heading"]))]
    numbered = sc.get("numbered", True)
    rows = []
    steps = sc["steps"]
    for i, st in enumerate(steps):
        text, at = st[0], st[1]; sub = st[2] if len(st) > 2 else None
        t = T(at)
        nxt = T(steps[i + 1][1]) if i + 1 < len(steps) else None
        seg = A("seg", t - 0.12, "grow", "", dur=0.25) if i > 0 else ""
        c = f'<div class="c">{i + 1 if numbered else "<b></b>"}</div>'
        subh = f'<div class="sub">{esc(sub)}</div>' if sub else ""
        rows.append(A("step", t, "left", f'{seg}{c}<div class="tx">{subh}<div>{hl(text)}</div></div>', on=nxt))
        sfx(t, "tick")
    h.append(f'<div class="steps{"" if numbered else " nonum"}">{"".join(rows)}</div>')
    return "".join(h)


def tpl_predict(sc, ep, T, s0, sfx):
    tb, tp = T(sc["bars_at"]), T(sc["pick_at"]) + 0.2
    win = sc["options"][0][0]
    h = [A("h2 small", s0, "up", "다음에 올 말은?")]
    h.append(A("pr-sent", s0 + 0.15, "up",
               f'{esc(sc["prompt"])} <span class="blank"><span class="caret" data-off="{tp:.3f}"></span>'
               + A("fill", tp, "pop", esc(win), dur=0.4) + '</span>'))
    sfx(tp, "pop")
    rows = []
    for i, (lab, pct) in enumerate(sc["options"]):
        t = tb + 0.18 * i
        cls = "win" if i == 0 else "lose"
        bar = A("bar", t + 0.1, "bar", "", dur=0.7, attrs=f'data-w="{pct / 50 * 100:.1f}"', tag="i")
        rows.append(A(f"pr-row", t, "left",
                      f'<span class="lab">{esc(lab)}</span><div class="track">{bar}</div>'
                      f'<span class="pct a" data-in="{t + 0.1:.3f}" data-fx="count" data-dur="0.7" data-to="{pct}">0%</span>',
                      on=tp, attrs=f'data-onclass="{cls}"'))
        sfx(t, "tick")
    h.append(f'<div class="pr-bars">{"".join(rows)}</div>')
    h.append(A("pr-loop", tp + 0.7, "up", f'한 단어씩 붙이고 {icon("arrow", "ia")} 또 다음 단어 {icon("arrow", "ia")} 수천 번 반복'))
    h.append(A("note", tb + 0.6, "fade", "* " + esc(sc["note"])))
    return "".join(h)


ICON_FOR = {"warn": "warn", "check": "check", "x": "x"}


def tpl_bullets(sc, ep, T, s0, sfx):
    h = []
    if sc.get("num"):
        h.append(A("bnum", s0, "pop", esc(sc["num"]), dur=0.45))
    h.append(A("h2" + (" withnum" if sc.get("num") else ""), s0 + 0.05, "up", hl(sc["heading"])))
    rows = []
    for i, it in enumerate(sc["items"]):
        text, at = it[0], it[1]; kind = it[2] if len(it) > 2 else sc.get("icon", "check")
        t = T(at)
        if kind == "num":
            ic = f'<div class="ib num">{i + 1}</div>'
        else:
            ic = f'<div class="ib {kind}">{icon(ICON_FOR.get(kind, "check"))}</div>'
        rows.append(A("bl", t, "left", f'{ic}<div class="tx">{hl(text)}</div>'))
        sfx(t, "tick")
    h.append(f'<div class="bullets">{"".join(rows)}</div>')
    return "".join(h)


def tpl_chat(sc, ep, T, s0, sfx):
    h = []
    if sc.get("label"):
        h.append(A("tagpill", s0, "pop", esc(sc["label"])))
    msgs = []
    times = [T(m["at"]) + 0.05 for m in sc["messages"]]
    for i, m in enumerate(sc["messages"]):
        t = times[i]
        if m["role"] == "user":
            msgs.append(A("msg user", t, "pop", f'<div class="bub">{hl(m["text"])}</div>', dur=0.4))
            sfx(t, "pop")
        else:
            full = plain(m["text"])
            nxt = times[i + 1] if i + 1 < len(times) else T(len(sc["lines"]) - 0.2)
            cps = max(24.0, len(full) / max(0.6, (nxt - t - 0.4)))
            stamp = ""
            if m.get("stamp"):
                ts = T(m["stamp_at"]) + 0.1
                stamp = A("cstamp", ts, "stamp", esc(m["stamp"]), dur=0.32)
                sfx(ts, "thump")
            msgs.append(A("msg ai", t, "up",
                          f'<div class="av">AI</div><div class="bub"><span class="typed" data-in="{t + 0.25:.3f}" '
                          f'data-cps="{cps:.1f}" data-txt="{html.escape(full, quote=True)}"></span>{stamp}</div>', dur=0.35))
            sfx(t, "tick")
    h.append(A("chatwin", s0, "up",
               f'<div class="bar"><i></i><i></i><i></i><span>AI 채팅</span></div><div class="msgs">{"".join(msgs)}</div>', dur=0.4))
    return "".join(h)


CHIP_COLORS = ["#C8FF4D", "#9D8CFF", "#5CE1E6", "#FFB547", "#FF7AB6", "#4DE3A1"]


def tpl_tokens(sc, ep, T, s0, sfx):
    toks = sc["sentence"]
    src = "".join(toks[:3]) + " " + toks[3] + " " + "".join(toks[4:])
    h = [A("h2 small", s0, "up", "AI가 글을 읽는 단위")]
    h.append(A("tk-src", s0 + 0.15, "up", esc(src)))
    h.append(A("tk-arrow", s0 + 0.55, "fade", icon("arrow", "ia rot")))
    chips = []
    for i, tk in enumerate(toks):
        t = s0 + 0.85 + 0.22 * i
        col = CHIP_COLORS[i % len(CHIP_COLORS)]
        chips.append(A("chip", t, "pop", esc(tk), dur=0.4, attrs=f'style="--c:{col}"'))
        sfx(t, "tick")
    h.append(f'<div class="tk-chips">{"".join(chips)}</div>')
    tc = s0 + 0.85 + 0.22 * len(toks) + 0.2
    h.append(A("tk-count", tc, "up", f'= 토큰 <em>{len(toks)}</em>개'))
    h.append(A("note", tc + 0.3, "fade", "* " + esc(sc["note"])))
    return "".join(h)


def tpl_context(sc, ep, T, s0, sfx):
    n = sc["n_blocks"]; t0, t1 = T(sc["fill_from"]), T(sc["fill_to"])
    tfog = T(1.35)
    h = [A("h2", s0, "up", hl(sc["heading"]))]
    blocks = []
    for i in range(n):
        t = t0 + (t1 - t0) * i / max(1, n - 1)
        side = "u" if i % 2 == 0 else "m"
        wpct = [62, 84, 48, 78, 56, 88, 52, 74, 66][i % 9]
        blocks.append(A(f"blk {side}", t, "pop", "", dur=0.3, attrs=f'style="width:{wpct}%"', on=tfog if i < 4 else None))
    h.append(A("ctxwin", s0 + 0.1, "up",
               f'<div class="lbl">대화 내용</div><div class="blks">{"".join(blocks)}</div>'
               + A("fog", tfog, "pop", "앞 내용이 흐려져요", dur=0.4)
               + f'<div class="meter"><span>기억 사용량</span><div class="track">'
               + A("bar", t0, "bar", "", dur=t1 - t0 + 0.3, attrs='data-w="100"', tag="i", on=t1) + '</div></div>'))
    sfx(tfog, "thump")
    return "".join(h)


def tpl_quote(sc, ep, T, s0, sfx):
    lines = sc["text"].split("\n")
    q = "".join(A("ln", s0 + 0.15 + 0.1 * i, "up", hl(l)) for i, l in enumerate(lines))
    return (A("qmark", s0, "pop", "“", dur=0.45) + f'<div class="qtext">{q}</div>'
            + A("who", s0 + 0.5, "up", "— " + esc(sc["who"])))


def tpl_cards2(sc, ep, T, s0, sfx):
    h = [A("h2", s0, "up", hl(sc["heading"]))]
    cs = []
    for c in sc["cards"]:
        t = T(c["at"])
        cs.append(A("qcard", t, "left", f'<div class="ct">{esc(c["title"])}</div><div class="cb">{esc(c["body"])}</div>'))
        sfx(t, "tick")
    h.append(f'<div class="qcards">{"".join(cs)}</div>')
    return "".join(h)


FORM_COLORS = ["#C8FF4D", "#5CE1E6", "#9D8CFF", "#FFB547"]


def tpl_formula(sc, ep, T, s0, sfx):
    h = [A("h2", s0, "up", "좋은 프롬프트 공식")]
    rows = []
    for i, (lab, desc, at) in enumerate(sc["blocks"]):
        t = T(at)
        plus = A("plus", t - 0.05, "pop", "+", dur=0.3) if i > 0 else ""
        rows.append(plus + A("frow", t, "left",
                             f'<div class="pill" style="--c:{FORM_COLORS[i]}">{esc(lab)}</div><div class="desc">{esc(desc)}</div>'))
        sfx(t, "tick")
    h.append(f'<div class="formula">{"".join(rows)}</div>')
    tr = T(sc["blocks"][-1][2]) + 0.7
    h.append(A("fres", tr, "up", "= <em>좋은 프롬프트</em>"))
    return "".join(h)


def tpl_compare(sc, ep, T, s0, sfx):
    b, g = sc["bad"], sc["good"]
    tb, tg = T(b["at"]) + 0.05, T(g["at"])
    sfx(tb, "pop"); sfx(tg, "pop")
    return (A("cmp bad", tb, "left", f'<div class="ch">{icon("x", "ic")} 이렇게 말고</div><div class="cx">{hl(b["text"])}</div>')
            + A("cmp good", tg, "left", f'<div class="ch">{icon("check", "ic")} 이렇게</div><div class="cx">{hl(g["text"])}</div>'))


def tpl_bigtext(sc, ep, T, s0, sfx):
    h = []
    if sc.get("kicker"):
        h.append(A("kick2", s0, "pop", esc(sc["kicker"]), dur=0.4))
    lines = sc["title"].split("\n")
    q = "".join(A("ln", s0 + 0.1 + 0.11 * i, "up", hl(l), dur=0.55) for i, l in enumerate(lines))
    h.append(f'<div class="btitle">{q}</div>')
    if sc.get("sub"):
        h.append(A("bsub", s0 + 0.2 + 0.11 * len(lines) + 0.3, "up", esc(sc["sub"])))
    return f'<div class="bigwrap">{"".join(h)}</div>'


def tpl_loop(sc, ep, T, s0, sfx):
    nodes = sc["nodes"]; n = len(nodes)
    cx, cy, r = 440, 520, 300
    h = [A("h2", s0, "up", hl(sc["heading"]))]
    circ = 2 * math.pi * r
    svg = (f'<svg class="ring" width="880" height="940" viewBox="0 0 880 940">'
           f'<circle cx="{cx}" cy="{cy}" r="{r}" class="a draw" data-in="{s0 + 0.1:.3f}" data-fx="draw" data-dur="1.2" '
           f'data-len="{circ:.1f}" style="stroke-dasharray:{circ:.1f};stroke-dashoffset:{circ:.1f}"/></svg>')
    h.append(svg)
    h.append(A("lcenter", s0 + 0.2, "pop", hl(sc["center"]), dur=0.45))
    tlast = T(nodes[-1][1])
    for i, (lab, at) in enumerate(nodes):
        ang = -math.pi / 2 + 2 * math.pi * i / n
        x, y = cx + r * math.cos(ang), cy + r * math.sin(ang)
        t = T(at)
        h.append(A("lnode", t, "pop", esc(lab), dur=0.4,
                   attrs=f'style="left:{x:.0f}px;top:{y:.0f}px" data-ang="{ang:.4f}"'))
        sfx(t, "tick")
    h.append(f'<div class="orbit" data-t0="{tlast + 0.4:.3f}" data-cx="{cx}" data-cy="{cy}" data-r="{r}" data-speed="1.6"></div>')
    return "".join(h)


def tpl_grid(sc, ep, T, s0, sfx):
    h = [A("h2", s0, "up", hl(sc["heading"]))]
    cs = []
    for i, (ic, title, sub, at) in enumerate(sc["cards"]):
        t = T(at)
        wide = " wide" if i == len(sc["cards"]) - 1 and len(sc["cards"]) % 2 == 1 else ""
        cs.append(A("gcard" + wide, t, "pop", f'{icon(ic, "gi")}<div><div class="gt">{esc(title)}</div><div class="gs">{esc(sub)}</div></div>', dur=0.4))
        sfx(t, "pop")
    h.append(f'<div class="grid">{"".join(cs)}</div>')
    return "".join(h)


def tpl_grid6(sc, ep, T, s0, sfx):
    h = [A("h2", s0, "up", hl(sc["heading"]))]
    cs = []
    for i, (text, at) in enumerate(sc["items"]):
        t = T(at)
        cs.append(A("g6", t, "pop", f'<div class="n">{i + 1:02d}</div><div class="t">{esc(text)}</div>', dur=0.4))
        sfx(t, "tick")
    h.append(f'<div class="grid6">{"".join(cs)}</div>')
    return "".join(h)


def tpl_outro(sc, ep, T, s0, sfx):
    h = [A("kick2", s0, "pop", "오늘의 핵심", dur=0.4)]
    rows = []
    for i, txt in enumerate(sc["recap"]):
        t = s0 + 0.25 + 0.28 * i
        rows.append(A("rc", t, "left", f'<div class="ib check">{icon("check")}</div><div class="tx">{esc(txt)}</div>'))
        sfx(t, "tick")
    h.append(f'<div class="recap">{"".join(rows)}</div>')
    if ep.get("next"):
        tn = T(0.45)
        h.append(A("nextc", tn, "up", f'<div class="nl">다음 편 {icon("arrow", "ia")}</div><div class="nt">{esc(ep["next"])}</div>'))
        sfx(tn, "pop")
    return "".join(h)


TEMPLATES = dict(hook=tpl_hook, split=tpl_split, steps=tpl_steps, predict=tpl_predict, bullets=tpl_bullets,
                 chat=tpl_chat, tokens=tpl_tokens, context=tpl_context, quote=tpl_quote, cards2=tpl_cards2,
                 formula=tpl_formula, compare=tpl_compare, bigtext=tpl_bigtext, loop=tpl_loop, grid=tpl_grid,
                 grid6=tpl_grid6, outro=tpl_outro)


# ───────────────────────── timeline ─────────────────────────

def tts_path(say):
    key = hashlib.sha1(f"{VOICE}|{SPEED}|{say}".encode()).hexdigest()[:16]
    return os.path.join(HERE, "build", "tts", key + ".wav")


def build_timeline(ep):
    t = 0.0
    scenes, caps, clips = [], [], []
    for si, sc in enumerate(ep["scenes"]):
        s0 = t
        lt = t + (LEAD if si == 0 else 0.42)
        times = []
        for li, line in enumerate(sc["lines"]):
            sub, say = line_texts(line)
            p = tts_path(say)
            if not os.path.exists(p):
                raise SystemExit(f"나레이션 없음 (narrate.py 먼저 실행): {say}")
            x, sr = read_wav(p)
            d = len(x) / sr
            times.append((lt, lt + d))
            clips.append((lt, p))
            caps.append(dict(s=lt, e=lt + d, sub=sub))
            lt += d + GAP
        last = times[-1][1]
        end = last + (END_HOLD if si == len(ep["scenes"]) - 1 else HOLD)
        scenes.append(dict(sc=sc, s=s0, e=end, times=times))
        t = end
    # 자막은 다음 자막 직전까지 유지 (같은 장면 안에서)
    for i in range(len(caps) - 1):
        if caps[i + 1]["s"] - caps[i]["e"] < 0.5:
            caps[i]["e"] = caps[i + 1]["s"] - 0.01
    return scenes, caps, clips, t


def make_T(times):
    def T(at):
        k = int(math.floor(at)); f = at - k
        if k >= len(times):
            return times[-1][1]
        a, b = times[k]
        return a + f * (b - a)
    return T


def caption_words(sub):
    out = []
    parts = re.split(r"(\[\[.*?\]\])", sub)
    toks = []
    for p in parts:
        if not p:
            continue
        isem = p.startswith("[[")
        txt = p[2:-2] if isem else p
        for w in re.split(r"(\s+)", txt):
            if w and not w.isspace():
                toks.append([w, isem])
            elif w:
                toks.append([" ", False])
    # 글자 수 기준 진행 비율
    weights = [len(re.sub(r"[^가-힣A-Za-z0-9]", "", w)) if w != " " else 0 for w, _ in toks]
    tot = max(1, sum(weights)); acc = 0
    for (w, em), wt in zip(toks, weights):
        out.append(dict(w=w, em=em, f=acc / tot))
        acc += wt
    return out


# ───────────────────────── audio ─────────────────────────

def synth_music(dur, seed=0):
    rng = np.random.default_rng(seed)
    n = int(dur * SR); tt = np.arange(n) / SR
    out = np.zeros(n, np.float32)
    # Fmaj7 - Em7 - Dm7 - Cmaj7 (MIDI)
    chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]
    bar = 4.0
    f = lambda m: 440 * 2 ** ((m - 69) / 12)
    for ci in range(int(dur / bar) + 2):
        ch = chords[ci % 4]; st = ci * bar
        a, b = int(st * SR), min(n, int((st + bar + 1.2) * SR))
        if a >= n:
            break
        seg = tt[a:b] - st
        env = np.minimum(1, seg / 0.8) * np.exp(-np.maximum(0, seg - bar) / 0.5)
        for m in ch:
            for det in (-0.12, 0.12):
                out[a:b] += 0.035 * env * np.sin(2 * np.pi * f(m + 12) * (1 + det / 100) * seg)
        out[a:b] += 0.05 * env * np.sin(2 * np.pi * f(ch[0] - 12) * seg)
        # 부드러운 벨 아르페지오 (8분음표)
        arp = [ch[0] + 12, ch[2] + 12, ch[1] + 24, ch[3] + 12, ch[2] + 24, ch[1] + 12, ch[3] + 24, ch[2] + 12]
        for k in range(8):
            ts = st + k * 0.5
            i0 = int(ts * SR)
            if i0 >= n:
                break
            L = min(n - i0, int(1.2 * SR)); s_ = np.arange(L) / SR
            vel = 0.022 * (1.0 if k % 2 == 0 else 0.7)
            out[i0:i0 + L] += vel * np.exp(-s_ / 0.35) * np.sin(2 * np.pi * f(arp[k]) * s_)
    # 원폴 로우패스
    from scipy.signal import lfilter
    y = lfilter([0.12], [1, -0.88], out).astype(np.float32)
    fade = np.minimum(1, tt / 1.5) * np.minimum(1, (dur - tt) / 1.8)
    return (y * np.clip(fade, 0, 1)).astype(np.float32)


def sfx_sound(kind):
    if kind == "tick":
        L = int(0.07 * SR); s = np.arange(L) / SR
        return 0.10 * np.exp(-s / 0.012) * np.sin(2 * np.pi * 1650 * s)
    if kind == "pop":
        L = int(0.12 * SR); s = np.arange(L) / SR
        fr = 520 + 900 * np.exp(-s / 0.02)
        return 0.16 * np.exp(-s / 0.03) * np.sin(2 * np.pi * np.cumsum(fr) / SR)
    if kind == "thump":
        L = int(0.25 * SR); s = np.arange(L) / SR
        fr = 70 + 140 * np.exp(-s / 0.03)
        return 0.38 * np.exp(-s / 0.07) * np.sin(2 * np.pi * np.cumsum(fr) / SR)
    if kind == "whoosh":
        L = int(0.45 * SR); s = np.arange(L) / SR
        rng = np.random.default_rng(7); nz = rng.standard_normal(L)
        env = np.sin(np.pi * np.clip(s / 0.45, 0, 1)) ** 2
        y = np.zeros(L); acc = 0.0
        for i in range(L):
            a = 0.02 + 0.25 * env[i]
            acc += a * (nz[i] - acc); y[i] = acc
        return 0.22 * env * y
    raise ValueError(kind)


def build_audio(clips, sfx_events, total, path):
    n = int((total + 0.5) * SR)
    voice = np.zeros(n, np.float32)
    for t, p in clips:
        x, sr = read_wav(p)
        i = int(t * SR); voice[i:i + len(x)] += x[: n - i]
    pk = np.max(np.abs(voice)) or 1
    voice *= 0.89 / pk
    fx = np.zeros(n, np.float32)
    for t, kind in sfx_events:
        s = sfx_sound(kind); i = int(t * SR)
        if i < n:
            fx[i:i + len(s)] += s[: n - i]
    m = synth_music(n / SR)
    music = np.zeros(n, np.float32); music[: min(n, len(m))] = m[:n]
    # 더킹: 목소리가 나올 때 음악을 줄임
    env = np.abs(voice)
    win = int(0.25 * SR)
    cs = np.concatenate([[0.0], np.cumsum(env, dtype=np.float64)])
    lo = np.clip(np.arange(n) - win // 2, 0, n); hi = np.clip(np.arange(n) + win // 2, 0, n)
    env = ((cs[hi] - cs[lo]) / win).astype(np.float32)
    duck = 1 - 0.55 * np.clip(env / 0.05, 0, 1)
    mix = voice + 0.55 * fx + 0.75 * music * duck
    mix = np.clip(mix, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())


# ───────────────────────── page ─────────────────────────

def build_html(ep, scenes, caps, total, sfx_events):
    def sfx(t, kind):
        sfx_events.append((t, kind))
    body = []
    for i, s in enumerate(scenes):
        sc = s["sc"]
        T = make_T(s["times"])
        inner = TEMPLATES[sc["type"]](sc, ep, T, s["s"], sfx)
        body.append(f'<section class="scene {sc["type"]}" data-s="{s["s"]:.3f}" data-e="{s["e"]:.3f}">{inner}</section>')
        if i > 0:
            sfx(s["s"], "whoosh")
    capdata = [dict(s=c["s"], e=c["e"], w=caption_words(c["sub"])) for c in caps]
    css = open(os.path.join(HERE, "assets", "style.css"), encoding="utf-8").read()
    js = open(os.path.join(HERE, "assets", "runtime.js"), encoding="utf-8").read()
    return f"""<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>{css}</style></head>
<body><div id="stage">
<div id="bg"><div class="blob b1"></div><div class="blob b2"></div><div class="dots"></div></div>
<div id="hdr"><span class="brand"><i></i>{esc(SERIES)}</span><span class="epn">{ep['id']:02d}<b> / {NEP:02d}</b></span></div>
<div id="prog"><i></i></div>
{''.join(body)}
<div id="cap"></div>
<div id="foot">{esc(SERIES)} · 국내외 AI 강의 핵심만 골라 1분 요약</div>
</div>
<script>window.TOTAL={total:.3f};window.CAPS={json.dumps(capdata, ensure_ascii=False)};</script>
<script>{js}</script></body></html>"""


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        print(r.stdout[-3000:], r.stderr[-3000:])
        raise SystemExit(f"실패: {' '.join(cmd[:3])}")
    return r


def loudnorm(src_v, src_a, out):
    first = run(["ffmpeg", "-hide_banner", "-i", src_a, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json",
                 "-f", "null", "-"])
    js = json.loads(first.stderr[first.stderr.rindex("{"):first.stderr.rindex("}") + 1])
    af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
          f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true,"
          f"aresample=48000")
    run(["ffmpeg", "-hide_banner", "-y", "-i", src_v, "-i", src_a, "-af", af, "-ac", "2", "-c:v", "copy",
         "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", default="")
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--jobs", type=int, default=1)
    args = ap.parse_args()
    want = {int(e) for e in args.ep.split(",") if e}
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    for ep in EPISODES:
        if want and ep["id"] not in want:
            continue
        bd = os.path.join(HERE, "build", f"ep{ep['id']:02d}")
        os.makedirs(bd, exist_ok=True)
        scenes, caps, clips, total = build_timeline(ep)
        sfx_events = []
        page = build_html(ep, scenes, caps, total, sfx_events)
        hp = os.path.join(HERE, "assets", f"_ep{ep['id']:02d}.html")  # assets/ 안에 둬야 폰트 상대경로가 맞음
        open(hp, "w", encoding="utf-8").write(page)
        print(f"EP{ep['id']:02d} {ep['title']} — {total:.1f}s, 장면 {len(scenes)}개")
        if args.preview:
            times = [min(s["e"] - 0.3, s["times"][-1][1]) for s in scenes]
            run(["node", os.path.join(HERE, "render.js"), hp, os.path.join(bd, "preview"), "stills", ",".join(f"{t:.2f}" for t in times)])
            continue
        aw = os.path.join(bd, "audio.wav"); vv = os.path.join(bd, "video.mp4")
        build_audio(clips, sfx_events, total, aw)
        run(["node", os.path.join(HERE, "render.js"), hp, vv, "video", f"{total:.3f}", str(FPS)])
        out = os.path.join(HERE, "out", f"ai101_ep{ep['id']:02d}.mp4")
        loudnorm(vv, aw, out)
        print("  →", out)


if __name__ == "__main__":
    main()
