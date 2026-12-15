"""Compare candidate voices for the public Due-Dag script. No match data required."""
import os, sys, subprocess, random, time, pathlib
import torch
import numpy as np
import soundfile as sf

text = "Congratulations on the studio in Broogata. You'll be sharing the bathroom with me. You passed, then paid more. Walk me through that. Barcode. Sorry... have we met?"
parts = [
  "Male, 53, native Norwegian from Oslo speaking fluent English with a light Norwegian accent. A low, gravelly, slightly nasal voice, with a little breath catching at the ends of his sentences. Quiet and close to the mic. A landlord casually handing over a key, entirely sincere about the bathroom. A genuinely puzzled pause after 'paid more'. Suddenly snobbish and dismissive at the end. Subtle deadpan comic timing, natural conversational delivery.",
  "Older male, late fifties. Very distinct, worn, raspy, tobacco-stained baritone with a little vocal fry and a crooked smile. English, slight Scandinavian accent. You are a shady estate agent chatting to one man in a noisy pub, about to steal his deposit. Low intimate volume, confidential and warm. Sound amused and a bit incredulous at the auction. Give the final question a long, cold pause. Studio recording, only the isolated voice.",
  "English speaking male in his forties with a strong Norwegian accent. Thin, reedy, slightly hoarse with a funny nasal edge, quick and a little breathless. The ingratiating, overly familiar local salesman who won't go home. He thinks he's done the tenant a huge favour. Almost laughing in disbelief at the auction, then an awkward pause before he pretends not to recognise the man. Natural dialogue, a little rough around the edges."
]
out = pathlib.Path("takes")
out.mkdir(exist_ok=True)
def save(name, samples, rate):
    duration = len(samples)/rate
    assert 4 < duration <= 30 and np.isfinite(samples).all() and np.max(np.abs(samples)) > .01
    print(name, "duration", duration, flush=True)
    sf.write(name+".wav",samples,rate)
    subprocess.run(["ffmpeg","-nostdin","-loglevel","error","-i",name+".wav","-af","loudnorm=I=-17:TP=-2:LRA=9","-ar","24000","-ac","1","-b:a","64k","-y",str(out/(name+".mp3"))],check=True)

torch.set_num_threads(min(4,os.cpu_count() or 2))
def seed(i):
    random.seed(i)
    np.random.seed(i)
    torch.manual_seed(i)
if sys.argv[1]=="pocket":
    from pocket_tts import TTSModel
    model=TTSModel.load_model(temp=.55)
    for i,voice in enumerate(["javert","marius","peter_yearsley"]):
        try:
            seed(531+i)
            state=model.get_state_for_audio_prompt(voice)
            audio=model.generate_audio(state, text)
            save("pocket-"+voice,audio.detach().cpu().numpy().reshape(-1),model.sample_rate)
        except Exception as exc:
            print("Unable to audition",voice,str(exc)[:420])
    assert any(out.glob("*.mp3"))
else:
    from qwen_tts import Qwen3TTSModel
    model=Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign",device_map="cpu",dtype=torch.float32,attn_implementation="sdpa")
    i=int(sys.argv[1])
    seed(478+i)
    print("Generating", i, flush=True)
    with torch.inference_mode():
        wavs,rate=model.generate_voice_design(text=text,language="English",instruct=parts[i],max_new_tokens=315)
    save("dag-"+str(i+1),wavs[0],rate)
