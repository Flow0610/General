# AI 입문 101 — 쇼츠 강의 시리즈

AI를 처음 배우는 사람을 위한 **세로형 쇼츠 11편**(편당 35~42초)과, 1편부터 11편까지 이어 붙인 **합본 1편**입니다.
국내외 AI 교육 콘텐츠가 공통으로 하는 이야기만 골라 정리했습니다.
조사 대상은 안드레이 카파시, 3Blue1Brown, 앤드루 응, 구글·앤트로픽·OpenAI 공식 가이드, 조코딩, 테디노트, 노마드코더, 일잘러 장피엠 등입니다.

| 편 | 제목 | 핵심 | 파일 |
|---|---|---|---|
| 1 | AI 공부, 어디서부터? | AI를 쓰는 데는 코딩·수학이 필수가 아님. 학습 순서 5단계 | `out/ai101_ep01.mp4` |
| 2 | 챗GPT의 진짜 정체 | LLM은 다음 단어(토큰) 예측기. 확률로 고르므로 답이 매번 다름 | `out/ai101_ep02.mp4` |
| 3 | AI는 왜 당당하게 틀릴까 | 환각의 원인과 대처법 3가지 | `out/ai101_ep03.mp4` |
| 4 | 대화가 길면 AI가 헷갈리는 이유 | 토큰, 컨텍스트 창, 주제가 바뀌면 새 채팅 | `out/ai101_ep04.mp4` |
| 5 | 프롬프트 잘 쓰는 공식 | 신입사원에게 일 맡기듯: 작업 + 맥락 + 예시·자료 + 형식 | `out/ai101_ep05.mp4` |
| 6 | 설명 열 줄보다 예시 하나 | 예시 보여주기, 단계로 쪼개기, 추론 모드 | `out/ai101_ep06.mp4` |
| 7 | 첫 프롬프트, 완벽할 필요 없어요 | 평가하고 다시 고치기, "먼저 나에게 질문해줘" | `out/ai101_ep07.mp4` |
| 8 | AI 도구, 이렇게 고르세요 | 도구 이름 말고 종류로 기억하기, 같은 질문으로 비교하기 | `out/ai101_ep08.mp4` |
| 9 | 에이전트와 바이브 코딩 | 에이전트, 바이브 코딩, MCP, 최종 결정은 사람이 | `out/ai101_ep09.mp4` |
| 10 | AI 안전수칙 3가지 | 민감한 정보, 저작권, 맞장구(아첨) 주의 | `out/ai101_ep10.mp4` |
| 11 | 하루 15분 AI 루틴 | 매일 쓰기, 프롬프트 노트, 시리즈 총정리 | `out/ai101_ep11.mp4` |
| — | 합본 | 1~11편 연속 재생 | `out/ai101_full.mp4` |

전체 대본은 [SCRIPT.md](SCRIPT.md)에 있습니다.

## 만든 방식

모든 단계가 이 컨테이너 안에서 오프라인으로 돌아갑니다. 유료 API나 외부 TTS 서비스는 쓰지 않았습니다.

- **대본**: `episodes.py`. 장면마다 화면 템플릿과 나레이션 줄을 지정합니다.
- **나레이션**: Supertonic 3 한국어 TTS(Supertone, sherpa-onnx로 실행)를 쓰고, 음성은 남성 8번입니다. `narrate.py`가 만든 음성을 SenseVoice 음성인식으로 다시 받아 적어서, 발음이 틀린 줄을 찾아냅니다.
- **화면**: HTML/CSS 모션그래픽(`assets/style.css`, `assets/runtime.js`)을 Playwright로 프레임 단위 캡처하고 ffmpeg로 인코딩합니다. 폰트는 Pretendard(OFL)입니다.
- **오디오**: 나레이션에 직접 합성한 잔잔한 배경음(목소리가 나올 때 자동으로 작아짐)과 효과음을 섞고, 유튜브 기준인 -14 LUFS로 맞췄습니다.
- **규격**: 1080×1920, 30fps, H.264 + AAC 스테레오.

### 다시 만들기

```bash
bash setup_models.sh
```

```bash
export TTS_MODEL_DIR=~/.cache/ai-shorts-models/supertonic3
```

```bash
export ASR_MODEL_DIR=~/.cache/ai-shorts-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17
```

```bash
python3 narrate.py
```

```bash
python3 build.py
```

- 일부 편만 만들 때: `python3 build.py --ep 3,5`
- 장면별 스틸만 빠르게 확인할 때: `python3 build.py --ep 3 --preview`
- 목소리 바꾸기: `narrate.py --voice N`과 `build.py`의 `VOICE`를 같은 값으로 맞춥니다. 0~4번은 여성, 5~9번은 남성입니다.

## 참고한 자료

- Andrej Karpathy, "How I use LLMs" — 주제가 바뀌면 새 채팅: https://www.youtube.com/watch?v=EWvNQjAaOHw
- Andrej Karpathy, "Deep Dive into LLMs like ChatGPT" — 토큰, 환각: https://www.youtube.com/watch?v=7xTGNNLPyMI
- Andrej Karpathy, 바이브 코딩 원문 ("not too bad for throwaway weekend projects"): https://threadreaderapp.com/thread/1886192184808149383.html
- 3Blue1Brown, LLM 설명 영상: https://www.3blue1brown.com/lessons/mini-llm/
- Andrew Ng, Generative AI for Everyone — "갓 졸업한 똑똑한 신입", 첫 프롬프트는 너무 고민하지 말 것: https://www.coursera.org/learn/generative-ai-for-everyone
- Google Prompting Essentials — 작업·맥락·참고자료·평가·반복: https://www.coursera.org/google-learn/prompting-essentials
- Anthropic 프롬프트 가이드 — "뛰어나지만 처음 온 직원": https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/be-clear-and-direct
- Anthropic, Building effective agents — 에이전트의 정의: https://www.anthropic.com/research/building-effective-agents
- OpenAI 프롬프트 엔지니어링 가이드: https://platform.openai.com/docs/guides/prompt-engineering
- OpenAI 데이터 설정(학습 활용 여부): https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt
- Model Context Protocol 소개 — "AI의 USB-C 포트": https://modelcontextprotocol.io/docs/getting-started/intro
- 개인정보보호위원회 생성형 AI 안내: https://www.korea.kr/news/policyNewsView.do?newsId=148967924
- 한국저작권위원회 생성형 AI 저작권 안내: https://www.copyright.or.kr/gov/nuri/view.do?brdctsno=52591
- 국내 채널:
  - 조코딩: https://www.youtube.com/watch?v=P3jFI-VpyLg
  - 테디노트(RAG 설명): https://www.youtube.com/watch?v=1scMJH93v0M
  - 노마드코더 AI 기초 클럽: https://nomadcoders.co/ai-fundamentals-club
  - 일잘러 장피엠

영상 속 인용은 원문의 요지를 우리말로 옮긴 것입니다. 2편의 "다음 단어 확률"과 3편의 논문 목록은 설명을 위해 만든 예시입니다.
