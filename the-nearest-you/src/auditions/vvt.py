"""VibeVoice auditions: name:ref:cfg:seed:line ids"""
import sys,time,torch,soundfile as sf,os; torch.set_num_threads(4); sys.path.insert(0,'/home/user/code/the-nearest-you/src'); from script import LINES,spoken
from vibevoice.modular.modeling_vibevoice_inference import VibeVoiceForConditionalGenerationInference as M
from vibevoice.processor.vibevoice_processor import VibeVoiceProcessor
import json,shutil; c='/opt/models/VibeVoice/preprocessor_config.json'; d=json.load(open(c)); d['language_model_pretrained_name']='/opt/models/VibeVoice/qwen'; json.dump(d,open(c,'w'))
L={i:t for i,t,_ in LINES}; p=VibeVoiceProcessor.from_pretrained('/opt/models/VibeVoice'); m=M.from_pretrained('/opt/models/VibeVoice',torch_dtype=torch.bfloat16,device_map='cpu',attn_implementation='sdpa'); m.eval(); m.set_ddpm_inference_steps(num_steps=int(os.environ.get('ST',10))); print('OK loaded',flush=True)
for a in sys.argv[1:]:
    n,ref,cf,sd,ids=a.split(':'); torch.manual_seed(int(sd)); t=time.time(); x=p(text=['Speaker 1: '+spoken(' '.join(L[i] for i in ids.split('+')))],voice_samples=[[f'/opt/work/aud2/{ref}.wav']],padding=True,return_tensors='pt',return_attention_mask=True)
    o=m.generate(**x,max_new_tokens=None,cfg_scale=float(cf),tokenizer=p.tokenizer,generation_config={'do_sample':False},verbose=False); w=o.speech_outputs[0].float().squeeze().numpy(); sf.write(f'/opt/work/aud2/vv_{n}_{sd}.wav',w,24000); print('OK',n,sd,round(len(w)/24000,1),round(time.time()-t),flush=True)
