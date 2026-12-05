"""Check the exported, decoded audio; cannot judge musical taste or audibility of joins."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess

import numpy as np

from render import CUE_RANGES, MANIFEST, OUTPUT, RATE, measure
from scores import SCORES


def db(value):
    return 20 * math.log10(max(float(value), 1e-8))


def read_audio(ffmpeg, filename):
    return np.frombuffer(subprocess.check_output([
        ffmpeg, "-v", "error", "-i", str(filename), "-ar", str(RATE), "-ac", "2",
        "-f", "f32le", "-",
    ]), dtype="<f4").reshape(-1, 2)


def run(ffmpeg):
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8").split("export const AUDIO_THEMES = ")[1].rstrip().removesuffix(";"))
    assert set(manifest) == set(SCORES)
    tracks = []
    fingerprints = set()
    for key, theme in manifest.items():
        score = SCORES[key]
        measurements = {"theme": key, "bpm": theme["bpm"]}
        assert score.bpm == theme["bpm"]
        assert 45 <= theme["ambient"] <= 90
        assert len(set(score.verse)) == 8
        assert score.bars % score.motion_bars == 0, key
        seconds_per_bar = score.meter * 60 / score.bpm
        assert abs(theme["ambient"] - score.bars * seconds_per_bar) < 1 / RATE, key
        assert abs(theme["motion"] - score.motion_bars * seconds_per_bar) < 1 / RATE, key
        for stem in ("ambient", "motion", "cues"):
            target = OUTPUT / key / f"{stem}.mp3"
            assert target.stat().st_size == theme["bytes"][stem], target
            digest = hashlib.sha256(target.read_bytes()).digest()
            assert digest not in fingerprints, (key, stem)
            fingerprints.add(digest)
            audio = read_audio(ffmpeg, target)
            expected = theme[stem] if stem != "cues" else 10.5
            assert abs(len(audio) / RATE - expected) < .012, (key, stem, len(audio) / RATE, expected)
            assert np.isfinite(audio).all()
            assert np.max(np.abs(audio)) < .99
            if stem != "cues":
                loudness, peak = measure(ffmpeg, target)
                assert peak < -.30, (key, stem, peak)
                assert -33 < loudness < -15, (key, stem, loudness)
                # Measure the discontinuity on the exact transport boundary in PCM.
                end = min(len(audio), round(expected * RATE))
                join = np.max(np.abs(audio[end - 1] - audio[0]))
                assert join < .12, (key, stem, join)
                measurements[stem] = {"seconds": round(expected, 2), "lufs": loudness, "dbtp": peak, "join": round(float(join), 4)}
            else:
                for cue, (offset, duration) in CUE_RANGES.items():
                    segment = audio[round(offset * RATE):round((offset + duration) * RATE)]
                    rms = db(np.sqrt(np.mean(segment ** 2)))
                    assert -45 < rms < -14, (key, cue, rms)
                    measurements[cue] = {"seconds": duration, "rmsDbfs": round(rms, 1)}
        measurements["bytes"] = sum(theme["bytes"].values())
        tracks.append(measurements)
    assert len({tuple(score.verse) for score in SCORES.values()}) == 12
    return tracks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--json", type=Path)
    args = parser.parse_args()
    results = run(args.ffmpeg)
    print("Tema         BPM  Loop s  LUFS-I  dBTP   Empalme PCM   Descarga bytes")
    for track in results:
        bed = track["ambient"]
        print(f"{track['theme']:12} {track['bpm']:3}  {bed['seconds']:6.2f}  {bed['lufs']:6.2f}  "
              f"{bed['dbtp']:5.2f}  {bed['join']:11.4f}  {track['bytes']:14,}")
    print(f"{len(results)} temas, 36 MP3, 48 tramos de efectos. Total: {sum(track['bytes'] for track in results):,} bytes.")
    if args.json:
        args.json.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
