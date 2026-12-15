// Regenerate Due-Dag's fixed English lines. Requires Node 22, ffmpeg,
// kokoro-js@1.2.1 and @huggingface/transformers@3.5.1 installed locally.
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {KokoroTTS} from 'kokoro-js';

const sources=['data','dag-stories','dag-lines'].map(file=>fs.readFileSync('js/'+file+'.js','utf8'));
const tape=vm.runInNewContext(sources.join('\n')+'\nDagTape');
const clips=[...tape.clips],dir='assets/dag';
if(new Set(tape.clips.values()).size!==clips.length)throw Error('Clip hash collision');
fs.mkdirSync(dir,{recursive:true});
const partition=Number(process.argv[2]||0),partitions=Number(process.argv[3]||1);
const retake=new Set(process.argv.slice(4));
const voice=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'cpu'});
let count=0;
for(const [i,[line,hash]] of clips.entries()){
  if(i%partitions!==partition)continue;
  const target=dir+'/'+hash+'.mp3';
  if(fs.existsSync(target) && !retake.has(hash))continue;
  const out=await voice.generate(tape.spoken(line),{voice:tape.voice,speed:tape.speed});
  const sec=out.audio.length/out.sampling_rate;
  if(sec<.22||sec>14||!out.audio.every(Number.isFinite)||!out.audio.some(v=>Math.abs(v)>.05))throw Error('Invalid recording '+hash);
  const trim='silenceremove=start_periods=1:start_duration=0.012:start_threshold=-52dB:start_silence=0.045';
  execFileSync('ffmpeg',['-nostdin','-loglevel','error','-i','pipe:0','-af',trim+',areverse,'+trim+',areverse,loudnorm=I=-17:TP=-2:LRA=9',
    '-ar','24000','-ac','1','-codec:a','libmp3lame','-b:a','64k','-map_metadata','-1','-y',target],{input:new Uint8Array(out.toWav())});
  if(fs.statSync(target).size<1500)throw Error('Short audio '+hash);
  console.log(++count,hash,sec.toFixed(2),line);
}
