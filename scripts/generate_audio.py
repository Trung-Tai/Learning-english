"""Generate offline MP3 audio files from all local worker unit JSON files using edge-tts.

Usage:
    pip install edge-tts
    python scripts/generate_audio.py
"""

import asyncio
import json
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
WORKER_DIR = ROOT / "data" / "worker"
PUBLIC_DIR = ROOT / "public"

VOICE_US_FEMALE = "en-US-JennyNeural"
VOICE_US_MALE = "en-US-GuyNeural"


async def synthesize(text: str, out_path: Path, voice: str = VOICE_US_FEMALE) -> None:
    if out_path.exists():
        return
    out_path.parent.mkdir(parents=True, exist_ok=True)
    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(str(out_path))


async def process_unit(unit_file: Path) -> None:
    data = json.loads(unit_file.read_text(encoding="utf-8"))
    unit_slug = unit_file.stem.split("-")[1]  # e.g. '01' from 'unit-01-daily-work'
    out_dir = PUBLIC_DIR / "audio" / "worker" / f"u{unit_slug}"

    for item in data.get("vocabulary", []):
        audio_rel = item.get("audioFile")
        word_path = (PUBLIC_DIR / audio_rel) if audio_rel else (out_dir / f"{item['id']}.mp3")
        await synthesize(item["word"], word_path, VOICE_US_FEMALE)
        await synthesize(item["exampleEn"], word_path.with_name(f"{word_path.stem}-example.mp3"), VOICE_US_FEMALE)

    for dlg in data.get("speaking", {}).get("dialogues", []):
        dlg_id = dlg["id"]
        for idx, turn in enumerate(dlg.get("turns", []), start=1):
            voice = VOICE_US_MALE if turn["speaker"] in ("Manager", "Colleague", "Interviewer") else VOICE_US_FEMALE
            await synthesize(turn["en"], out_dir / f"{dlg_id}-turn-{idx}.mp3", voice)


async def main() -> None:
    unit_files = sorted(WORKER_DIR.glob("unit-*.json"))
    for uf in unit_files:
        print(f"Processing {uf.name}...")
        await process_unit(uf)
    print(f"Done! Audio files ready under {PUBLIC_DIR / 'audio'}")


if __name__ == "__main__":
    asyncio.run(main())
