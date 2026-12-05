"""Render the original Eventora arrangements with FluidSynth, NumPy and FFmpeg."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import shutil
import subprocess
import tempfile
import wave

import numpy as np

from midi_writer import Midi, pitch
from scores import SCORES
from winter_score import MIX_FILTER, shape_mix, write_orchestra

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "ruletas" / "rifas" / "audio" / "score-v1"
MANIFEST = OUTPUT.parent.parent / "raffle-audio-assets.js"
RATE = 44100
STEMS = {"ambient": "112k", "motion": "64k", "cues": "128k"}
CUE_RANGES = {"start": (0.0, 1.32), "tick": (1.6, .28), "brake": (2.2, 3.36), "winner": (6.05, 4.38)}
INTERVALS = {
    "maj": (0, 4, 7), "m": (0, 3, 7), "dim": (0, 3, 6, 9),
    "maj6": (0, 4, 7, 9), "6": (0, 4, 7, 9), "m6": (0, 3, 7, 9),
    "maj7": (0, 4, 7, 11), "m7": (0, 3, 7, 10), "7": (0, 4, 7, 10),
    "7b9": (0, 4, 7, 10, 13), "9": (0, 4, 7, 10, 14), "13": (0, 4, 7, 10, 14, 21),
    "m9": (0, 3, 7, 10, 14), "madd9": (0, 3, 7, 14), "add9": (0, 4, 7, 14),
    "sus4": (0, 5, 7, 10),
}

# Comping, bass accents, and drums are written independently of the lead phrases.
# Drum numbers are GM percussion (kick 36, brushes/rim 37, snare 38, clap 39).
GROOVES = {
    "classic":   ((0, 1.5, 3), (0, 2.5),   ((0, 41, 45), (2.5, 49, 31), (3.5, 45, 39))),
    "halloween": ((0, .75, 1.5, 2.25), (0, 1.5), ((0, 41, 53), (1.5, 37, 46), (2.5, 43, 57))),
    "confetti":  ((.5, 1.5, 2.5, 3.5), (.5, 1.5, 2.5, 3.5), ((0, 36, 76), (1, 36, 72), (1, 39, 67), (2, 36, 76), (3, 36, 71), (3, 39, 70))),
    "casino":    ((.7, 1.7, 2.7, 3.7), (0, 1, 2, 3), ((0, 51, 51), (1, 38, 47), (1.67, 51, 37), (2, 51, 50), (3, 38, 57), (3.67, 51, 37))),
    "neon":      ((0, .75, 1.5, 2.5, 3.25), (0, .5, 1.5, 2, 2.5, 3.5), ((0, 36, 70), (1, 40, 68), (2, 36, 72), (2.75, 36, 46), (3, 40, 71))),
    "aloha":     ((.5, 1.25, 2.5, 3.25, 3.75), (0, 1.5, 2.5, 3.5), ((0, 64, 56), (.75, 60, 58), (1.5, 62, 49), (2, 64, 59), (2.75, 69, 64), (3.5, 63, 56))),
    "galaxy":    ((0, .5, 1.25, 2, 2.75, 3.5), (0, 2), ((0, 36, 61), (1.5, 45, 49), (2.5, 41, 55), (3.5, 51, 34))),
    "spring":    ((0, .5, 1, 1.5, 2.5), (0, 2), ((0, 36, 31), (.5, 70, 40), (1.5, 54, 44), (2.5, 76, 41))),
    "ice":       ((0, .5, 1.25, 2, 2.5), (0, 1.5), ((0, 36, 37), (1, 81, 36), (2.5, 42, 27))),
    "romance":   ((0, 1, 2), (0,), ((1, 37, 32), (2.2, 70, 29))),
    "midnight":  ((.5, 1.25, 2.5, 3.5), (0, .75, 2, 3.25), ((0, 36, 60), (1, 38, 44), (1.75, 42, 34), (2.5, 36, 54), (3, 38, 49))),
}
MOVEMENT = {
    "classic": (43, 45, 51), "halloween": (41, 43, 37),
    "confetti": (36, 39, 46), "casino": (36, 38, 51), "neon": (36, 40, 42),
    "aloha": (64, 60, 70), "galaxy": (41, 45, 51), "spring": (76, 54, 70),
    "ice": (36, 81, 42), "romance": (36, 37, 70), "midnight": (36, 38, 42),
}




def chord_for(score, bar):
    sections = [line.split() for line in score.harmony.split("|")]
    field = sections[1 if (bar // 8) % 3 == 1 else 0][bar % 8]
    root, kind = field.split(":")
    return pitch(root), INTERVALS[kind]


def christmas_ambient(_key, _score, path, _seed):
    write_orchestra(path)


def christmas_motion(_key, score, path, seed):
    """Use unpitched percussion so the layer can repeat under any chord."""
    midi = Midi(score.bpm, seed)
    midi.channel(9, score.kit, 84, 64, 34)
    for bar in range(score.motion_bars):
        start = bar * score.meter
        for offset, drum, level in ((0, 36, 54), (1, 37, 45), (1.5, 61, 32),
                                    (2, 36, 42), (2.5, 61, 34), (3, 37, 46)):
            midi.note(9, drum, start + offset, .18, level + (5 if bar in (0, 4) else 0))
        if bar == score.motion_bars - 1:
            midi.note(9, 37, start + 3.50, .14, 39)
    midi.write(path, score.meter * score.motion_bars)


def christmas_cues(_key, score, path, seed):
    midi = Midi(60, seed)
    for channel, program, volume, pan in zip(range(6), (*score.programs, 60),
                                             (111, 86, 71, 96, 89, 84), (61, 76, 70, 53, 68, 59)):
        midi.channel(channel, program, volume, pan, 46)
    midi.channel(9, score.kit, 79, 63, 25)
    start, _ = CUE_RANGES["start"]
    midi.phrase(0, score.signal, start + .025, 90, 1.15)
    midi.note(1, pitch("C4"), start + .105, .57, 64)
    midi.note(3, pitch("C3"), start + .045, .75, 67)
    tick, _ = CUE_RANGES["tick"]
    midi.note(0, pitch("G5"), tick + .018, .076, 81)
    midi.note(9, 37, tick + .011, .084, 54)

    brake, _ = CUE_RANGES["brake"]
    suspense = ((.04, "G3"), (.58, "D4"), (1.03, "F4"), (1.47, "G4"),
                (1.87, "B4"), (2.22, "D5"), (2.55, "F5"), (2.87, "G5"))
    for index, (offset, note) in enumerate(suspense):
        midi.note(0, pitch(note), brake + offset, .30, 55 + index * 3)
    midi.note(3, pitch("G2"), brake + .10, 2.93, 67)
    midi.note(4, pitch("F4"), brake + .30, 2.73, 46)

    win, win_duration = CUE_RANGES["winner"]
    midi.phrase(0, score.victory, win + .095, 91, 3.8, .94)
    for offset, bass, chord, sustain in ((.05, "C3", ("C4", "E4", "G4"), 1.12),
                                         (1.17, "G2", ("B3", "D4", "F4"), 1.16),
                                         (2.33, "C3", ("C4", "E4", "G4", "C5"), 1.63)):
        midi.note(3, pitch(bass), win + offset, sustain - .04, 78)
        for index, note in enumerate(chord):
            midi.note(4, pitch(note), win + offset + .024 * index, sustain - .085, 60 + index * 4)
            midi.note(1, pitch(note) + 12, win + offset + .093 * index, .58, 55 + index * 5)
    midi.note(5, pitch("G4"), win + 2.43, 1.23, 64)
    midi.note(2, pitch("C5"), win + 2.52, 1.23, 65)
    midi.write(path, win + win_duration)


def ambient_midi(key, score, path, seed):
    midi = Midi(score.bpm, seed)
    expansive = key in ("galaxy", "ice", "romance")
    for channel, program, volume, pan in zip(range(5), score.programs, (104, 88, 86, 99, 70), (60, 40, 85, 64, 65)):
        midi.channel(channel, program, volume, pan, 63 if expansive else 31, 22 if key in ("neon", "galaxy") else 0)
    if key in ("spring", "classic", "romance"):
        sp = {"spring": 0, "classic": 14, "romance": 49}[key]
        midi.channel(5, sp, 74, 77, 38)
    midi.channel(9, score.kit, 77 if expansive else 90, 64, 24)
    comp, basses, drums = GROOVES[key]
    shift = (score.swing - .5) if score.swing else 0
    for bar in range(score.bars):
        start = bar * score.meter
        root, intervals = chord_for(score, bar)
        going_up = bar % 4 != 3
        section = (bar // 8) % 3
        motif = score.bridge if section == 1 else score.verse
        level = 66 + (5 if section == 1 else 0) + (4 if section == 2 else 0)
        midi.phrase(0, motif[bar % 8], start, level, score.meter, .95 if expansive else .86, shift)
        if key in ("classic", "romance", "galaxy", "ice", "spring", "neon"):
            for index, interval in enumerate(intervals[1:4]):
                onset = .13 + index * .055
                midi.note(4, root + interval + 12, start + onset, score.meter - onset - .12, 35 + section * 5)
        for i, time in enumerate(comp):
            # Pizzicato and arpeggios leave space between notes. Strummed instruments time their notes separately.
            if key in ("halloween", "galaxy", "ice", "neon", "spring", "classic"):
                interval = intervals[(i + bar % 2) % len(intervals)]
                midi.note(1, root + 12 + interval, start + time, .42 if key == "halloween" else .57, 55 + (i % 2) * 6)
            else:
                for j, interval in enumerate(intervals[:4]):
                    offset = j * (.033 if key in ("aloha", "romance") else .009)
                    midi.note(1, root + 12 + interval, start + time + offset, .32 if key in ("casino", "aloha") else .52, 46 + (i % 2) * 5)
        for i, time in enumerate(basses):
            bass_root = root - 12 if root >= 48 else root
            choices = (0, intervals[1], 7, intervals[-1] % 12)
            interval = choices[i % 4] if i else 0
            if key == "casino" and i == len(basses) - 1:
                upcoming, _ = chord_for(score, (bar + 1) % score.bars)
                interval = (upcoming - root - 1) % 12
            midi.note(3, bass_root + interval, start + time, .70 if key in ("midnight", "casino") else .83, 60 + (i == 0) * 12)
        if bar % 2 == 1 or section == 1:
            at = start + score.meter - 1.0
            for n, interval in enumerate(intervals[-2:][::1 if going_up else -1]):
                register = 24 if key in ("ice", "spring", "galaxy") else 12
                if key == "aloha":
                    for j, bend in enumerate((-2200, -1430, -810, -450, -170, 0)):
                        value = 8192 + bend
                        midi.event(at + n * .38 + j * .042, [226, value & 127, value >> 7])
                midi.note(2, root + interval + register, at + n * .38, .53, 49 + section * 3)
        if key in ("spring", "classic", "romance") and bar % 4 in (1, 3):
            for i, interval in enumerate(intervals[1:4]):
                midi.note(5, root + interval + 12 + (12 if key == "spring" else 0), start + 1 + i * .35, .66, 44)
        for time, drum, velocity in drums:
            midi.note(9, drum, start + time, .16, velocity + ((bar % 4 == 3) * 6))
        if key in ("confetti", "neon", "midnight", "aloha") or (key == "casino" and bar % 4 != 0):
            for i in range(score.meter * 2):
                midi.note(9, 70 if key == "aloha" else 42, start + i / 2, .12, 36 + (i % 2) * 7)
    midi.write(path, score.bars * score.meter)


def motion_midi(key, score, path, seed):
    midi = Midi(score.bpm, seed)
    midi.channel(9, score.kit, 94, 64, 30)
    low, accent, top = MOVEMENT[key]
    for bar in range(score.motion_bars):
        for beat in range(score.meter):
            position = bar * score.meter + beat
            midi.note(9, top, position + .50 + (score.swing - .5 if score.swing else 0), .16, 55 - (beat % 2) * 8)
            if beat % 2 == 0 or key in ("confetti", "neon"):
                midi.note(9, low, position, .22, 75 - beat * 3)
            if beat % 2 or key == "aloha":
                midi.note(9, accent, position + (.25 if key == "aloha" else 0), .18, 66 + bar * 3)
            if bar == 3 or key in ("confetti", "neon", "aloha"):
                midi.note(9, top, position + .77, .14, 38 + beat * 4)
    midi.write(path, score.meter * score.motion_bars)


def cues_midi(key, score, path, seed):
    midi = Midi(60, seed)
    lead, backing, answer, bass, pad = score.programs
    for channel, program, volume, pan in zip(range(5), (lead, backing, answer, bass, pad), (112, 88, 87, 95, 78), (62, 45, 82, 64, 65)):
        midi.channel(channel, program, volume, pan, 52)
    midi.channel(9, score.kit, 95, 64, 28)
    root, intervals = chord_for(score, 0)
    sonic_key = root + 12
    start, _ = CUE_RANGES["start"]
    midi.phrase(0, score.signal, start + .035, 84, 1.15)
    midi.note(3, root - 12, start + .03, .64, 68)
    tick, _ = CUE_RANGES["tick"]
    midi.note(2, sonic_key + 12, tick + .018, .071, 65)
    brake, _ = CUE_RANGES["brake"]
    tension_root, tension = chord_for(score, 7)
    for i, time in enumerate((.08, .64, 1.13, 1.55, 1.91, 2.23, 2.51, 2.75, 2.98)):
        midi.note(1, tension_root + 12 + tension[i % len(tension)], brake + time, .26, 50 + i * 4)
        midi.note(9, MOVEMENT[key][i % 3], brake + time, .12, 42 + i * 4)
    win, _ = CUE_RANGES["winner"]
    midi.phrase(0, score.victory, win + .12, 91, 3.8, .97)
    midi.note(3, root - 12, win + .13, 1.01, 89)
    midi.note(3, root, win + 1.56, 1.54, 83)
    for index, interval in enumerate(intervals):
        midi.note(4, sonic_key + interval, win + .25 + index * .18, 2.50, 57 + index * 4)
        midi.note(1, sonic_key + interval, win + 1.56 + index * .083, 1.4, 70)
        midi.note(2, sonic_key + 12 + interval, win + 1.91 + index * .12, .84, 61)
    low, accent, top = MOVEMENT[key]
    for time, key_, velocity in ((.05, low, 92), (.40, accent, 70), (.76, low, 72),
                                 (1.03, top, 71), (1.31, top, 78), (1.53, 49, 81), (1.57, low, 93)):
        midi.note(9, key_, win + time, .20, velocity)
    midi.write(path, win + 4.38)


def midi_wave(midi, dest, fluidsynth, bank):
    subprocess.run([fluidsynth, "-ni", "-q", "-g", ".73", "-r", str(RATE),
                    "-o", "synth.reverb.room-size=0.68", "-o", "synth.reverb.level=0.61",
                    "-o", "synth.reverb.damp=0.38", "-F", str(dest), str(bank), str(midi)],
                   check=True, stdout=subprocess.DEVNULL)
    with wave.open(str(dest), "rb") as stream:
        if stream.getsampwidth() != 2 or stream.getnchannels() != 2:
            raise ValueError("FluidSynth must output stereo 16-bit PCM")
        return np.frombuffer(stream.readframes(stream.getnframes()), dtype="<i2").reshape(-1, 2).astype(np.float32) / 32768


def add(buffer, value, time, gain=1):
    offset = int(round(time * RATE))
    count = min(len(value), len(buffer) - offset)
    if count > 0:
        buffer[offset:offset + count] += value[:count] * gain


def effect(kind, duration, rng, direction=1):
    """Authored stereo synthesized foley; the instrument recordings are rendered separately."""
    presets = {
        # Start pitch, pitch ratio, metal/noise mix, vibrato and partials.
        "crystal": (870, 1.7, .14, 5, (1, 2.39, 3.74)),
        "ghost": (218, 2.2, .29, 6, (1, 2, 2.78)), "drop": (119, 2.9, .64, 3, (1, 2, 3, 5)),
        "jackpot": (1390, 1.4, .21, 16, (1, 2.72, 4.16)), "arcade": (272, 5.0, .16, 17, (1, 2, 3, 5)),
        "island": (410, .67, .52, 7, (1, 1.51, 2.20)), "nebula": (155, 3.8, .58, 4, (1, 1.5, 2.7)),
        "birds": (1820, 2.0, .08, 12, (1, 1.42)), "frost": (1185, 1.55, .14, 8, (1, 2.16, 3.84)),
        "rose": (420, 1.49, .09, 4, (1, 2.01, 3.19)), "lounge": (195, .73, .45, 3, (1, 1.48, 2.73)),
    }
    frequency, ratio, tint, vibrato, partials = presets[kind]
    seconds = np.arange(round(duration * RATE), dtype=np.float32) / RATE
    unit = seconds / duration
    curve = unit if direction > 0 else 1 - unit
    if kind in ("arcade", "jackpot"):
        curve = np.floor(curve * 8) / 8
    base = frequency * (ratio ** curve) * (1 + .07 * np.sin(seconds * 2 * np.pi * vibrato))
    phase = np.cumsum(base) * (2 * np.pi / RATE)
    tone = sum(np.sin(phase * partial + i * .8) / (1 + i * 1.7) for i, partial in enumerate(partials)) / 1.9
    hiss = rng.normal(0, 1, len(seconds)).astype(np.float32)
    hiss = np.convolve(hiss, np.ones(5) / 5, 'same') - np.convolve(hiss, np.ones(51) / 51, 'same')
    if kind in ("island", "birds", "jackpot"):
        tone *= .60 + .40 * np.sin(seconds * np.pi * vibrato) ** 4
        hiss *= .34 + .66 * np.sin(seconds * np.pi * (vibrato + 3)) ** 6
    envelope = np.minimum(1, unit * 14) * (1 - unit) ** (1.05 if direction > 0 else 2.6)
    signal = ((1 - tint) * tone + tint * hiss) * envelope
    delay = min(len(signal) - 1, int((.051 if kind in ("frost", "nebula", "ghost") else .017) * RATE))
    right = signal * .66
    if delay > 0:
        right[delay:] += signal[:-delay] * .30
    return np.column_stack((signal * .82, right)).astype(np.float32)


def circular(audio, frames):
    result = np.zeros((frames, 2), dtype=np.float32)
    result[:min(len(audio), frames)] = audio[:frames]
    # Fold the last room tail into the head of the loop instead of fading to silence.
    tail = audio[frames:frames + min(frames, 2 * RATE)]
    if len(tail):
        taper = np.minimum(1, np.linspace(2.2, 0, len(tail), dtype=np.float32))
        result[:len(tail)] += tail * taper[:, None]
    return result


def texture(score, stem, buffer, seed):
    rng = np.random.default_rng(seed)
    tag = score.effect
    if stem == "ambient":
        bar = score.meter * 60 / score.bpm
        if tag in ("birds", "ghost", "nebula", "frost", "island", "jackpot"):
            for measure in range(1, score.bars, 4):
                seconds = .9 if tag in ("ghost", "nebula", "frost") else .32
                add(buffer, effect(tag, seconds, rng, (-1) ** measure), (measure + .66) * bar, .075 if tag != "ghost" else .10)
    elif stem == "motion" and tag != "winter-piano":
        beat = 60 / score.bpm
        for position in np.arange(beat / 2, len(buffer) / RATE - .19, beat):
            add(buffer, effect(tag, .18, rng, -1), position, .063)
    elif stem == "cues":
        if tag != "winter-piano":
            for cue, (start, duration) in CUE_RANGES.items():
                if cue == "winner":
                    for offset, span, level in ((.04, .56, .22), (.56, .5, .14), (1.54, 1.08, .19), (2.62, .7, .16)):
                        add(buffer, effect(tag, span, rng, 1), start + offset, level)
                elif cue == "brake":
                    for offset, span in ((.02, 1.02), (.9, .93), (1.67, .88), (2.34, .68)):
                        add(buffer, effect(tag, span, rng), start + offset, .13)
                else:
                    add(buffer, effect(tag, min(duration - .035, .7), rng, 1 if cue == "start" else -1), start + .009, .20)
        # Isolate MP3 cue ranges and soften the tail of every independently triggered sound.
        for index, (start, duration) in enumerate(CUE_RANGES.values()):
            end = round((start + duration) * RATE)
            fade = min(round(.10 * RATE), round(duration * RATE / 2))
            buffer[end - fade:end] *= np.linspace(1, 0, fade)[:, None]
            next_start = list(CUE_RANGES.values())[index + 1][0] if index < len(CUE_RANGES) - 1 else len(buffer) / RATE
            buffer[end:round(next_start * RATE)] = 0


def wave_write(path, samples):
    with wave.open(str(path), "wb") as stream:
        stream.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        stream.writeframes((np.clip(samples, -.999, .999) * 32767).astype("<i2").tobytes())


def measure(ffmpeg, path):
    process = subprocess.run([ffmpeg, "-hide_banner", "-i", str(path), "-af", "loudnorm=print_format=json",
                              "-f", "null", "-"], check=True, capture_output=True, text=True)
    metrics = json.loads(process.stderr[process.stderr.rfind("{"):process.stderr.rfind("}") + 1])
    return float(metrics["input_i"]), float(metrics["input_tp"])


def master(samples, stem, temp, ffmpeg, target, prefilter=None):
    peak = np.max(abs(samples))
    samples *= min(1.0, .87 / peak)
    pcm = temp / f"{stem}.wav"
    wave_write(pcm, samples)
    if stem == "cues":
        for cue, (offset, duration) in CUE_RANGES.items():
            start = round(offset * RATE)
            end = round((offset + duration) * RATE)
            rms = np.sqrt(np.mean(samples[start:end] ** 2))
            aim = {"start": .099, "tick": .085, "brake": .053, "winner": .121}[cue]
            samples[start:end] *= min(aim / max(rms, .001), .87 / max(np.max(abs(samples[start:end])), .01))
        wave_write(pcm, samples)
        gain = 0
    else:
        if prefilter:
            filtered = temp / f"{stem}-filtered.wav"
            subprocess.run([ffmpeg, "-loglevel", "error", "-y", "-i", str(pcm),
                            "-af", prefilter, str(filtered)], check=True)
            pcm = filtered
        loudness, peak_db = measure(ffmpeg, pcm)
        goal = -19.5 if stem == "ambient" else -25.0
        gain = min(goal - loudness, -1.65 - peak_db)
    subprocess.run([ffmpeg, "-loglevel", "error", "-y", "-i", str(pcm), "-map_metadata", "-1",
                    "-af", f"volume={gain:.4f}dB", "-c:a", "libmp3lame", "-b:a", STEMS[stem],
                    "-write_xing", "1", str(target)], check=True)


def render_theme(key, score, args):
    seed = 1081 + list(SCORES).index(key) * 127
    output = OUTPUT / key
    output.mkdir(parents=True, exist_ok=True)
    ambient, motion, cues = ((christmas_ambient, christmas_motion, christmas_cues) if key == "christmas"
                             else (ambient_midi, motion_midi, cues_midi))
    stems = {"ambient": (ambient, score.bars * score.meter * 60 / score.bpm),
             "motion": (motion, score.meter * score.motion_bars * 60 / score.bpm),
             "cues": (cues, 10.5)}
    with tempfile.TemporaryDirectory(prefix=f"eventora-{key}-") as folder:
        temp = Path(folder)
        for stem, (compose, seconds) in stems.items():
            midi = temp / f"{stem}.mid"
            compose(key, score, midi, seed)
            if args.midi_dir:
                args.midi_dir.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(midi, args.midi_dir / f"{key}-{stem}.mid")
            raw = midi_wave(midi, temp / f"{stem}-fluid.wav", args.fluidsynth, args.soundfont)
            frames = round(seconds * RATE)
            samples = circular(raw, frames) if stem != "cues" else np.pad(raw[:frames], ((0, max(0, frames - len(raw))), (0, 0)))
            piano_bed = key == "christmas" and stem == "ambient"
            if piano_bed:
                shape_mix(samples, RATE, loop=True)
            texture(score, stem, samples, seed)
            master(samples, stem, temp, args.ffmpeg, output / f"{stem}.mp3", MIX_FILTER if piano_bed else None)
    track = {
        "title": score.title, "style": score.style, "bpm": score.bpm,
        "ambient": round(stems["ambient"][1] * RATE) / RATE,
        "motion": round(stems["motion"][1] * RATE) / RATE,
        "preview": round(min(score.meter * score.preview_bar * 60 / score.bpm, 8), 4),
        "bytes": {stem: (output / f"{stem}.mp3").stat().st_size for stem in STEMS},
    }
    if score.revision:
        track["revision"] = score.revision
    return track


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--soundfont", type=Path, required=True)
    parser.add_argument("--fluidsynth", default="fluidsynth")
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--midi-dir", type=Path)
    parser.add_argument("--theme", choices=SCORES)
    args = parser.parse_args()
    if not args.soundfont.is_file():
        parser.error("SoundFont file not found")
    digest = hashlib.sha256()
    with args.soundfont.open("rb") as bank:
        for part in iter(lambda: bank.read(1024 * 1024), b""):
            digest.update(part)
    print(f"SoundFont SHA256 {digest.hexdigest()}", flush=True)
    tracks = {}
    if args.theme:
        if not MANIFEST.is_file():
            parser.error("Generate the full catalog before rendering a single theme")
        tracks = json.loads(MANIFEST.read_text(encoding="utf-8").split("export const AUDIO_THEMES = ", 1)[1].rstrip(";\n"))
    for key, score in SCORES.items():
        if not args.theme or key == args.theme:
            tracks[key] = render_theme(key, score, args)
            print(f"{key:11} {tracks[key]['ambient']:6.2f}s  {sum(tracks[key]['bytes'].values()):>9,} bytes", flush=True)
    MANIFEST.write_text("// Generated by scripts/raffle-audio/render.py\n"
                        "export const AUDIO_DIRECTORY = 'audio/score-v1';\n"
                        + "export const AUDIO_CUES = " + json.dumps(CUE_RANGES, ensure_ascii=False) + ";\n"
                        + "export const AUDIO_THEMES = " + json.dumps(tracks, ensure_ascii=False, indent=2) + ";\n",
                        encoding="utf-8")


if __name__ == "__main__":
    main()
