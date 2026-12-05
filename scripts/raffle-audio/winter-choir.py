"""Render the local C-major Coro de invierno arrangement."""
import argparse
from pathlib import Path
import subprocess
import tempfile

import numpy as np

from render import RATE, measure, midi_wave, wave_write
from winter_score import DURATION, MIX_FILTER, shape_mix, write_orchestra




def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--soundfont", type=Path, required=True)
    parser.add_argument("--fluidsynth", default="fluidsynth")
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--output", type=Path, default=Path(__file__).with_name("winter-choir.mp3"))
    args = parser.parse_args()

    with tempfile.TemporaryDirectory(prefix="eventora-winter-") as directory:
        filenames = ("piano.mid", "orchestra.wav", "shaped.wav", "master.wav")
        midi, orchestra, shaped, master = (Path(directory) / name for name in filenames)
        write_orchestra(midi)
        samples = midi_wave(midi, orchestra, args.fluidsynth, args.soundfont)[:round(DURATION * RATE)].copy()
        shape_mix(samples, RATE)
        samples *= min(1, .86 / np.max(np.abs(samples)))
        wave_write(shaped, samples)
        subprocess.run([args.ffmpeg, "-loglevel", "error", "-y", "-i", str(shaped),
                        "-af", MIX_FILTER,
                        str(master)], check=True)
        loudness, peak = measure(args.ffmpeg, master)
        gain = min(-17.5 - loudness, -2.0 - peak)
        subprocess.run([args.ffmpeg, "-loglevel", "error", "-y", "-i", str(master),
                        "-af", f"volume={gain:.4f}dB", "-c:a", "libmp3lame", "-b:a", "160k",
                        "-metadata", "title=Coro de invierno — Instrumental en Do mayor",
                        "-metadata", "artist=Eventora Studio",
                        str(args.output)], check=True)


if __name__ == "__main__":
    main()
