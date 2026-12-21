"""Build offline Bulgarian clips with espeakng-loader 0.2.4 and lameenc 1.9.0."""
from pathlib import Path
import ctypes as c
import json
import espeakng_loader as loader
import lameenc

root = Path(__file__).resolve().parents[1]
lines = {k:v[0] for k,v in json.loads((root/'src/kid/lessons.json').read_text('utf8')).items()}
for file in (root/'src/content/activities').rglob('*.json'):
    game=json.loads(file.read_text('utf8'))
    if game['engine'] in ('semantic-choice','discovery'):
        for index,r in enumerate(game['params']['rounds']):
            question=r.get('prompt') or r.get('clue')
            if question:
                lines[f"{game['id']}-{index}"]=question
import sys
if '--missions' in sys.argv:
    lines=json.load(sys.stdin)
out=root/'public/guides'
out.mkdir(exist_ok=True)
lib=loader.load_library()
rate=lib.espeak_Initialize(2,0,str(Path(loader.get_data_path()).parent).encode(),0)
assert rate>0 and lib.espeak_SetVoiceByName(b'bg+f3')==0
lib.espeak_SetParameter(1,145,0)
chunks=[]
@c.CFUNCTYPE(c.c_int,c.c_void_p,c.c_int,c.c_void_p)
def receive(data,count,events):
    if data and count:
        chunks.append(c.string_at(data,count*2))
    return 0
lib.espeak_SetSynthCallback(receive)
for key,line in lines.items():
    raw=line.encode('utf8')
    chunks.clear()
    assert lib.espeak_Synth(raw,len(raw)+1,0,1,0,1,None,None)==0
    encoder=lameenc.Encoder()
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_bit_rate(56)
    audio=encoder.encode(b''.join(chunks))+encoder.flush()
    assert len(audio)>1800 and any(b''.join(chunks))
    (out/(key+'.mp3')).write_bytes(audio)
print(len(lines),rate)