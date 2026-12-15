from pathlib import Path
import re, difflib, json, subprocess
from faster_whisper import WhisperModel
script = r"""
const vm=require('vm'),fs=require('fs');
const src=['data','dag-stories','dag-lines'].map(f=>fs.readFileSync('js/'+f+'.js','utf8'));
const t=vm.runInNewContext(src.join('\n')+'\nDagTape');
console.log(JSON.stringify([...t.clips].map(([line,id])=>[id,t.spoken(line)])));
"""
lines=dict(json.loads(subprocess.check_output(['node','-e',script])))
normal=lambda t:re.sub('[^a-z]','',t.lower())
model=WhisperModel('base.en',device='cpu',compute_type='int8',cpu_threads=4)
results=[]
for path in sorted(Path('takes').glob('*.mp3')):
    text=lines[path.stem]
    segments,info=model.transcribe(str(path),language='en',beam_size=1,temperature=0,
        condition_on_previous_text=False,without_timestamps=True)
    heard=''.join(s.text for s in segments)
    ratio=difflib.SequenceMatcher(None,normal(heard),normal(text)).ratio()
    print('CHECK',path.stem,round(info.duration,2),round(ratio,3),text,'|',heard.strip(),flush=True)
