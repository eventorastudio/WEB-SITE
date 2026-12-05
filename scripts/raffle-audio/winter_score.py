"""Shared score for the C-major instrumental in the preview and raffle."""
import re

import numpy as np

from midi_writer import Midi, pitch


BPM = 96
BEATS_PER_BAR = 4
BEAT_SECONDS = 60 / BPM

# The G in bar four is a turnaround on the fourth beat.
FIRST_VERSE = (
    ("C",), ("Dm", "G"), ("F", "G"), ("C", "G"),
    ("C", "C7"), ("F", "Fm"), ("C", "D7"), ("G",),
)
SECOND_VERSE = (
    ("C",), ("Dm", "G"), ("F", "G"), ("C", "G"),
    ("C",), ("F", "Fm"), ("C", "Dm"), ("G",),
)
FORM = (FIRST_VERSE, SECOND_VERSE, FIRST_VERSE, (("C",),))
DURATION_BEATS = BEATS_PER_BAR * sum(map(len, FORM))
DURATION = DURATION_BEATS * BEAT_SECONDS

VOICINGS = {
    "C": ("C3", "G3", ("E4", "G4", "C5")),
    "Dm": ("D3", "A3", ("F4", "A4", "D5")),
    "G": ("G2", "D3", ("D4", "G4", "B4")),
    "F": ("F2", "C3", ("F4", "A4", "C5")),
    "Fm": ("F2", "C3", ("F4", "Ab4", "C5")),
    "C7": ("C3", "G3", ("E4", "G4", "Bb4")),
    "D7": ("D3", "A3", ("F#4", "A4", "C5")),
}

PIANO_LEAD = (
    ("-:.5 G4:.5 C5:1 B4:.5 G4:.5 E4:1", "A4:1 F4:.5 A4:.5 B4:1 G4:1",
     "A4:.75 G4:.25 F4:1 G4:.5 B4:.5 D5:1", "C5:1.5 G4:.5 E4:1 D4:1",
     "E4:.5 G4:.5 C5:1 Bb4:.75 G4:.25 E4:1", "F4:.5 A4:.5 C5:1 Ab4:1 F4:1",
     "E4:.5 G4:.5 C5:1 A4:.5 F#4:.5 D4:1", "D5:1 B4:.5 A4:.5 G4:1 -:1"),
    ("-:.5 G4:.5 E5:1 D5:.5 C5:.5 G4:1", "F4:.75 A4:.25 D5:1 B4:.5 A4:.5 G4:1",
     "A4:.5 C5:.5 F5:1 D5:1 B4:1", "E5:1.5 G4:.5 C5:1 D5:1",
     "E5:1 G5:.5 E5:.5 D5:1 C5:1", "A4:.5 C5:.5 F5:1 Ab5:.5 G5:.5 F5:1",
     "E5:.75 G5:.25 E5:1 D5:1 F5:1", "G5:1.25 D5:.75 B4:1 G4:.75 -:.25"),
)

# Standard tuning. These are the two populated strings of the supplied tab.
GUITAR_TAB = (
    ("----------------", "--5----6-5-4-5--"),
    ("----------------", "-6----7-8-------"),
    ("--5--7-8-10--8--", "----------------"),
    ("7--5-3----3---4-", "----------------"),
    ("-------0--0--0--", "-1--3-----------"),
    ("5--3--8---8-----", "-------------1-3"),
    ("-0--0--5--3--1--", "----------------"),
    ("----------------", "3--1------------"),
)


def tab_pitches(rows):
    return sorted((match.start() / BEATS_PER_BAR, pitch(open_string) + int(match.group()))
                  for open_string, frets in zip(("E4", "B3"), rows)
                  for match in re.finditer(r"\d+", frets))


def write_piano_bar(midi, start, rows):
    notes = tab_pitches(rows)
    for index, (at, key) in enumerate(notes):
        following = notes[index + 1][0] if index + 1 < len(notes) else BEATS_PER_BAR
        duration = min(1.15, (following - at) * .94)
        midi.note(12, key, start + at, duration, 88 if index == 0 else 77)


def write_ensemble(midi, start, length, chord, section, phrase_end):
    root_name, fifth_name, names = VOICINGS[chord]
    root, fifth = pitch(root_name), pitch(fifth_name)
    tones = [pitch(name) for name in names]
    intensity = (0, 11, 3, 2)[section]

    midi.note(5, root, start, min(length - .08, 1.85), 66 + intensity)
    if length == 4:
        midi.note(5, fifth, start + 2, 1.72, 57 + intensity)
    for i, key in enumerate(tones):
        attack = .07 + i * .025
        midi.note(4, key - 12, start + attack, length - attack - .07, 52 + intensity - i)

    piano_pulses = (1.06, 3.06) if length == 4 else (.46,)
    if start == 0:
        piano_pulses = (.24, *piano_pulses)
    piano_strength = (56, 60, 48, 53)[section]
    for pulse in piano_pulses:
        for i, key in enumerate(tones):
            onset = pulse + .029 * i
            midi.note(10, key - 12, start + onset, min(.81, length - onset - .07),
                      piano_strength - i)
    if section != 2:
        for pulse, key in zip((.28, .78, 1.28, 1.78), (root + 12, tones[0], tones[1], tones[2])):
            if pulse + .18 < length:
                midi.note(11, key, start + pulse, min(.66, length - pulse - .05), 43 + intensity)

    if phrase_end and section in (0, 1, 3):
        onset = .72 if start == 0 else .03
        midi.note(8, tones[-1], start + onset, min(length - onset - .03, 2.26), 48 + intensity)
    if section in (1, 3):
        midi.note(6, tones[0] - 12, start + .22, length - .34, 47 + intensity)


def write_orchestra(path):
    midi = Midi(BPM, seed=864)
    midi.event(0, b"\xff\x58\x04\x04\x02\x18\x08", 0)
    midi.event(0, b"\xff\x59\x02\x00\x00", 0)
    # Strings, cello, horn, tubular bells, grand piano and harp.
    # The piano melody has its own channel so it can sit above the accompaniment.
    for channel, program, level, pan, room in (
        (4, 49, 92, 72, 59), (5, 42, 100, 47, 48), (6, 60, 77, 57, 57),
        (8, 14, 81, 78, 62), (10, 0, 90, 50, 48), (11, 46, 87, 73, 56),
        (12, 0, 114, 56, 43),
    ):
        midi.channel(channel, program, level, pan, room)

    bar_index = 0
    for section, bars in enumerate(FORM):
        for within, chords in enumerate(bars):
            start = bar_index * BEATS_PER_BAR
            change = 3 if within == 3 else 2
            boundaries = (0, BEATS_PER_BAR) if len(chords) == 1 else (0, change, BEATS_PER_BAR)
            for index, (chord, beat, end) in enumerate(zip(chords, boundaries, boundaries[1:])):
                write_ensemble(midi, start + beat, end - beat, chord, section,
                               index == 0 and (within in (0, 5, 7)))
            if section < 2:
                midi.phrase(12, PIANO_LEAD[section][within], start, 83 + 6 * section, sustain=.91)
            if section == 2:
                write_piano_bar(midi, start, GUITAR_TAB[within])
            if section == 3:
                midi.note(12, pitch("C5"), start, 3.02, 74)
            bar_index += 1

    midi.write(path, DURATION_BEATS)


MIX_FILTER = "highpass=f=36,equalizer=f=280:t=q:w=0.85:g=1.6,treble=g=-3.4:f=4300"


def shape_mix(samples, rate, *, loop=False):
    times = (0, .19, 3.0, 18.0, 36.7, 40.0, 57.2, 61.0, DURATION)
    # A matching gain at both ends lets the score's room tail carry over.
    levels = ((.73, .74, .77, .83, 1, .91, .98, .86, .73) if loop
              else (0, .61, .77, .83, 1, .91, .98, .86, 0))
    seconds = np.arange(len(samples), dtype=np.float64) / rate
    samples *= np.interp(seconds, times, levels)[:, None]
