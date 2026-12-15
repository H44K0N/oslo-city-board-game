import os, sys, random, numpy as np, soundfile as sf, subprocess as sp
from pathlib import Path
src = 'tools/due-dag-a.mp3'
Path('takes').mkdir(exist_ok=True)
sp.run(['ffmpeg','-nostdin','-loglevel','error','-i',src,'-ar','24000','-ac','1','-y','take.wav'],check=True)
a,rate=sf.read("take.wav")
def region(lo,hi):
    return a[round(lo*rate):round(hi*rate)]
def save(key,samples):
    sf.write("temp.wav",samples,24000)
    sp.run(['ffmpeg','-nostdin','-loglevel','error','-i','temp.wav','-af','loudnorm=I=-17:TP=-2:LRA=9','-ar','24000','-ac','1','-b:a','80k','-y','takes/'+key+'.mp3'],check=True)
key = sys.argv[1]
if key == 'master':
    for t in [5,9.6]:
        print([ (round(i,2),round(10*np.log10(np.mean(region(i,i+.04)**2)+1e-10))) for i in np.arange(t,t+1.28,.04) ])
    save('Brugata',region(0,5.60))
    save('Auction',region(5.60,10.10))
    save('Barcode',region(10.10,13.68))
    sys.exit()
import torch
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(min(4,os.cpu_count() or 2))
ref_text="Congratulations on the studio in Broogata. You'll be sharing the bathroom with me. You passed, then paid more. Walk me through that."
ref=region(0,10.10)
size='0.6B' if key=='small' else '1.7B'
if key=='auction':
    ref_text="You passed, then paid more. Walk me through that."
    ref=region(5.60,10.10)
model=Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-"+size+"-Base",device_map="cpu",dtype=torch.float32,attn_implementation="sdpa")
with torch.inference_mode():
    random.seed(481)
    np.random.seed(481)
    torch.manual_seed(481)
    prompt=model.create_voice_clone_prompt(ref_audio=(ref.astype('float32'),rate),ref_text=ref_text)
    for n,text in enumerate(["I'd have taken less. But I respect your decision.", "Mark-vye-en. That's my old coat in the window. How fucking much?", "Brugata."]):
        wav,sr=model.generate_voice_clone(text=text,language="English",voice_clone_prompt=prompt,max_new_tokens=102,temperature=0.8)
        print(key,n,len(wav[0])/sr)
        save(key+'-'+str(n),wav[0])
