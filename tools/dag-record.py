"""Record Due-Dag from the selected synthetic performance. Run from the game root.
Requires Python 3.11, CPU torch + torchaudio 2.8, qwen-tts 0.1.1, Node, ffmpeg and sox.
python tools/dag-record.py           # fill missing clips
python tools/dag-record.py --only 8035fc20 --seed 2  # retake one
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import random
import subprocess
import tempfile

import numpy as np
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

parser = argparse.ArgumentParser()
parser.add_argument('--out', type=Path, default=Path('assets/dag'))
parser.add_argument('--only', nargs='+')
parser.add_argument('--seed', type=int, default=0)
parser.add_argument('--part', type=int, default=0)
parser.add_argument('--parts', type=int, default=1)
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
assert 0 <= args.part < args.parts
source = Path('tools/due-dag-a.mp3')
assert hashlib.sha256(source.read_bytes()).hexdigest() == 'f4f12c66cb9bdbc68797975dee8da2128fde66c9ab9d2fb41f20d5241e03729f'
script = r"""
const vm=require('vm'),fs=require('fs');
const src=['data','dag-stories','dag-lines'].map(f=>fs.readFileSync('js/'+f+'.js','utf8'));
const t=vm.runInNewContext(src.join('\n')+'\nDagTape');
console.log(JSON.stringify([...t.clips].map(([line,id])=>[id,t.spoken(line)])));
"""
lines = json.loads(subprocess.check_output(['node','-e',script]))
assert len(dict(lines)) == len(lines)
if args.only and set(args.only) - set(dict(lines)):
    raise ValueError('Unknown clip ID')
# Keep the exact takes, including the breath before "You passed".
master = {'d9f9b07b': (0,5.60), 'd2a2dbcb': (5.60,10.10), 'd4210461': (10.10,13.68)}
tmp = tempfile.TemporaryDirectory()
folder = Path(tmp.name)
def convert(*tail):
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y',*map(str,tail)],check=True)
convert('-i',source,'-ar',24000,'-ac',1,folder/'actor.wav')
actor,sr = sf.read(folder/'actor.wav',dtype='float32')
assert sr == 24000
def section(lo,hi):
    return actor[round(lo*sr):round(hi*sr)]

def save(key,wave,words):
    assert len(wave) and np.isfinite(wave).all() and np.max(np.abs(wave))>.005
    sf.write(folder/'temp.wav',wave,sr)
    convert('-i',folder/'temp.wav','-af','loudnorm=I=-17:TP=-2:LRA=9','-ar',sr,'-ac',1,'-b:a','80k',args.out/(key+'.mp3'))
    print('TAKE',key,round(len(wave)/sr,2),words,flush=True)

# Balance the recording jobs by script length. Only fixed text goes into this model.
todo = sorted(lines,key=lambda row:(-len(row[1]),row[0]))
if args.only:
    todo = [row for row in todo if row[0] in args.only]
else:
    todo = [row for row in todo if not (args.out/(row[0]+'.mp3')).exists()]
todo = todo[args.part::args.parts]
for key,words in todo:
    if key in master:
        save(key,section(*master[key]),words)
todo = [(k,t) for k,t in todo if k not in master]
if not todo:
    raise SystemExit(0)

torch.set_num_threads(min(4,os.cpu_count() or 2))
def seed(value):
    value %= 2**32
    torch.manual_seed(value)
    random.seed(value)
    np.random.seed(value)
seed(481)
model = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base',
    device_map='cpu',dtype=torch.float32,attn_implementation='sdpa')
with torch.inference_mode():
    prompt = model.create_voice_clone_prompt(
        ref_audio=(section(5.60,10.10),sr),
        ref_text="You passed, then paid more. Walk me through that.")
    for key,words in todo:
        n = len(words.split())
        limit = max(3.3, min(12, 1.8+len(words)*.14))
        for attempt in range(2):
            seed(int(key,16)+attempt+args.seed*12345)
            wav,rate = model.generate_voice_clone(text=words,language='English',voice_clone_prompt=prompt,
                max_new_tokens=int(12.5*limit)+2,temperature=.80)
            duration = len(wav[0])/sr
            if rate==sr and max(.24,.13*n) <= duration < limit:
                save(key,wav[0],words)
                break
            print('Unexpected duration',key,duration,flush=True)
        else:
            raise ValueError('Retake required for '+key)
