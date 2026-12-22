"""Generate offline MP3 audio files from local unit JSON using edge-tts.

Usage:
    pip install edge-tts
    python scripts/generate_audio.py
"""

import asyncio
import json
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
WORKER_UNIT = ROOT / "data" / "worker" / "unit-01-daily-work.json"
AUDIO_OUT = ROOT / "public" / "audio" / "worker" / "u01"

VOICE_US_FEMALE = "en-US-JennyNeural"
VOICE_US_MALE = "en-US-GuyNeural"


async def synthesize(text: str, out_path: Path, voice: str = VOICE_US_FEMALE) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(str(out_path))


async def main() -> None:
    data = json.loads(WORKER_UNIT.read_text(encoding="utf-8"))

    for item in data.get("vocabulary", []):
        slug = item["id"].replace("w-", "")
        await synthesize(item["word"], AUDIO_OUT / f"{slug}.mp3", VOICE_US_FEMALE)
        await synthesize(item["exampleEn"], AUDIO_OUT / f"{slug}-example.mp3", VOICE_US_FEMALE)

    for dlg in data.get("speaking", {}).get("dialogues", []):
        dlg_id = dlg["id"]
        for idx, turn in enumerate(dlg.get("turns", []), start=1):
            voice = VOICE_US_MALE if turn["speaker"] in ("Manager", "Colleague") else VOICE_US_FEMALE
            await synthesize(turn["en"], AUDIO_OUT / f"{dlg_id}-turn-{idx}.mp3", voice)

    print(f"Done! Audio files saved under {AUDIO_OUT}")


if __name__ == "__main__":
    asyncio.run(main())
