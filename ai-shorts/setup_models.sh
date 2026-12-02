#!/usr/bin/env bash
# 나레이션에 필요한 오프라인 모델을 내려받는다 (인터넷 TTS 서비스 불필요).
#  - TTS: Supertonic 3 (Supertone, 31개 언어/한국어 지원). Hugging Face 대신
#         sherpa-onnx 로 변환된 사본을 담은 npm 패키지 @3sln/donki-lle-voice-multi(1~3) 에서 추출
#  - ASR(발음 검수용, 선택): SenseVoice (한국어 포함), sherpa-onnx GitHub 릴리스
# 사용: bash setup_models.sh [모델 폴더, 기본 ~/.cache/ai-shorts-models]
set -euo pipefail
DEST="${1:-$HOME/.cache/ai-shorts-models}"
mkdir -p "$DEST/dl" "$DEST/supertonic3"
cd "$DEST/dl"
for p in @3sln/donki-lle-voice-multi @3sln/donki-lle-voice-multi-2 @3sln/donki-lle-voice-multi-3; do
  npm pack --silent "$p@0.1.1" >/dev/null
done
for f in *.tgz; do mkdir -p "${f%.tgz}" && tar -xzf "$f" -C "${f%.tgz}"; done
python3 -I "$(dirname "$(readlink -f "$0")")/tools/extract_voice.py" "$DEST/dl" "$DEST/supertonic3"

ASR=sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17
if [ ! -d "$DEST/$ASR" ]; then
  curl -L -o asr.tar.bz2 "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$ASR.tar.bz2"
  tar -xjf asr.tar.bz2 -C "$DEST" && rm -f asr.tar.bz2 "$DEST/$ASR/model.onnx"
fi
pip install -q sherpa-onnx numpy scipy
echo "export TTS_MODEL_DIR=$DEST/supertonic3"
echo "export ASR_MODEL_DIR=$DEST/$ASR"
