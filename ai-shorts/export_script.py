# -*- coding: utf-8 -*-
"""episodes.py 의 대본을 읽기 좋은 마크다운(SCRIPT.md)으로 내보낸다."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from episodes import EPISODES, SERIES  # noqa: E402

SCENE_NAMES = dict(hook="오프닝", split="비교 카드", steps="단계", predict="다음 단어 예측", bullets="목록", chat="채팅 예시",
                   tokens="토큰 쪼개기", context="컨텍스트 창", quote="인용", cards2="출처 카드", formula="공식",
                   compare="나쁜 예 / 좋은 예", bigtext="핵심 문장", loop="순환 도식", grid="도구 지도", grid6="핵심 정리",
                   outro="오늘의 핵심")


def clean(s):
    return (s["sub"] if isinstance(s, dict) else s).replace("[[", "**").replace("]]", "**")


out = [f"# {SERIES} — 쇼츠 대본\n", "각 편 35~42초, 세로 1080×1920. **굵은 글씨**는 화면 자막에서 강조색으로 표시되는 부분입니다.\n"]
for ep in EPISODES:
    out.append(f"\n## {ep['id']}편. {ep['title']}  \n`{ep['tag']}` · 파일: `out/ai101_ep{ep['id']:02d}.mp4`\n")
    for i, sc in enumerate(ep["scenes"], 1):
        out.append(f"\n**장면 {i} — {SCENE_NAMES.get(sc['type'], sc['type'])}**\n")
        for ln in sc["lines"]:
            out.append(f"- {clean(ln)}")
        if sc["type"] == "outro":
            out.append("  - 화면: " + " / ".join(sc["recap"]))
    if ep.get("next"):
        out.append(f"\n▶ 다음 편: {ep['next']}")
open(os.path.join(HERE, "SCRIPT.md"), "w", encoding="utf-8").write("\n".join(out) + "\n")
print("SCRIPT.md 작성 완료")
