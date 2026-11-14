"""Encode the Scatter sound sprite to OGG (Vorbis) and MP3 with Blender's built-in ffmpeg.

    blender -b --factory-startup --python encode_sounds.py

Reads art/scatter/sounds/scatter_sounds.wav (made by make_sounds.py) and writes .ogg and .mp3 to src/scatter/assets/audio.
The WAV stays as the master; the game loads the compressed files (Howler picks what the browser supports).
"""
import os

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
AUDIO = os.path.abspath(os.path.join(HERE, '..', '..', 'src', 'scatter', 'assets', 'audio'))
SRC = os.path.join(HERE, 'sounds', 'scatter_sounds.wav')

scene = bpy.context.scene
scene.render.fps = 100
seq = scene.sequence_editor_create()
strips = seq.strips if hasattr(seq, 'strips') else seq.sequences
s = strips.new_sound('sprite', SRC, channel=1, frame_start=1)
scene.frame_start = 1
scene.frame_end = int(s.frame_final_end)
for container, codec, ext in (('OGG', 'VORBIS', 'ogg'), ('MP3', 'MP3', 'mp3')):
    out = os.path.join(AUDIO, f'scatter_sounds.{ext}')
    bpy.ops.sound.mixdown(filepath=out, check_existing=False, container=container, codec=codec, format='S16',
                          mixrate=44100, bitrate=160, accuracy=1024, split_channels=False)
    print('encoded', out, os.path.getsize(out))
