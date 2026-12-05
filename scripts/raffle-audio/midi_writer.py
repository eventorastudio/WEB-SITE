"""Small standard MIDI writer shared by the offline Eventora arrangements."""
import random
import re
import struct


PPQ = 960


def pitch(name):
    match = re.fullmatch(r"([A-G])([#b]?)(-?\d+)", name)
    if not match:
        raise ValueError(f"Invalid note: {name}")
    letter, accidental, octave = match.groups()
    return (int(octave) + 1) * 12 + dict(zip("CDEFGAB", (0, 2, 4, 5, 7, 9, 11)))[letter] + {"#": 1, "b": -1, "": 0}[accidental]


def notes(line):
    for token in line.split():
        name, duration = token.split(":")
        yield None if name == "-" else pitch(name), float(duration)


def vlq(number):
    result = [number & 127]
    while number > 127:
        number >>= 7
        result.append((number & 127) | 128)
    return bytes(reversed(result))


class Midi:
    def __init__(self, bpm, seed):
        self.events = [(0, 0, b"\xff\x51\x03" + round(60_000_000 / bpm).to_bytes(3, "big"))]
        self.rng = random.Random(seed)

    def event(self, time, message, order=1):
        self.events.append((max(0, round(time * PPQ)), order, bytes(message)))

    def channel(self, channel, program, volume, pan, reverb, chorus=0):
        self.event(0, [192 + channel, program], 0)
        for control, value in [(7, volume), (10, pan), (91, reverb), (93, chorus)]:
            self.event(0, [176 + channel, control, value], 0)

    def note(self, channel, key, time, length, velocity, human=True):
        velocity = max(1, min(127, velocity + (self.rng.randint(-5, 5) if human else 0)))
        if human and time > .025:
            time += self.rng.uniform(-.012, .014)
        self.event(time, [144 + channel, key, velocity], 2)
        self.event(time + length, [128 + channel, key, 0], 1)

    def phrase(self, channel, line, start, velocity, limit=10, sustain=.88, swing=0):
        cursor = 0.0
        for key, duration in notes(line):
            if cursor + duration > limit + .001:
                raise ValueError(f"Overfull phrase: {line}")
            if key is not None:
                offset = swing if abs(cursor % 1 - .5) < .002 else 0
                strength = 5 if cursor == 0 else (-5 if duration <= .25 else 0)
                self.note(channel, key, start + cursor + offset, duration * sustain, velocity + strength)
            cursor += duration

    def write(self, path, length):
        track = bytearray()
        previous = 0
        for tick, _, data in sorted(self.events):
            track.extend(vlq(tick - previous) + data)
            previous = tick
        track.extend(vlq(max(0, round(length * PPQ) - previous)) + b"\xff\x2f\x00")
        path.write_bytes(b"MThd" + struct.pack(">IHHH", 6, 0, 1, PPQ) + b"MTrk" + struct.pack(">I", len(track)) + track)
