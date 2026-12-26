"""Record the narration (VoxCPM2). Lines that belong together are spoken in one go, at the speaker's own pace, continuing from a
reference clip of the same designed voice talking casually. Several passages are generated side by side.
  python narrate.py <group>:<seed> ...      a group goes by its first line; 'all:<seed>' records every group"""
import sys, os, time, torch, soundfile as sf; from voxcpm import VoxCPM
from voxcpm.modules.minicpm4.model import apply_rotary_pos_emb
from script import LINES, TOGETHER, spoken
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../audio'); REF = os.environ.get('REF', f'{A}/voice_reference.wav'); REFT = open(f'{A}/voice_reference.txt').read().strip()
O = os.environ.get('OUT', '/opt/work/takes2'); CFG = float(os.environ.get('CFG', 2.0)); STEPS = int(os.environ.get('STEPS', 10)); B = int(os.environ.get('B', 8)); os.makedirs(O, exist_ok=True)
class Cache:
    """What each passage has said so far; every row keeps its own position."""
    def __init__(s, lm, n, size):
        c = lm.config; d = c.kv_channels or c.hidden_size // c.num_attention_heads; s.lm = lm; s.k, s.v = torch.zeros(2, c.num_hidden_layers, n, c.num_key_value_heads, size, d, dtype=torch.bfloat16); s.p = torch.zeros(n, dtype=torch.long)
    def fill(s, r, kv):
        for i, (k, v) in enumerate(kv): n = k.size(2); s.k[i, r, :, :n] = k[0]; s.v[i, r, :, :n] = v[0]
        s.p[r] = n
    def step(s, h):
        lm, p = s.lm, s.p; n = len(p); r = torch.arange(n); L = int(p.max()) + 1; mask = (torch.arange(L)[None] <= p[:, None])[:, None, None]; rope = [x[:, None, None] for x in lm.rope_emb(p)] if lm.rope_emb is not None else None
        for i, l in enumerate(lm.layers):
            a = l.self_attn; x = l.input_layernorm(h); q = a.q_proj(x).view(n, a.num_heads, 1, a.head_dim); k = a.k_proj(x).view(n, a.num_key_value_heads, 1, a.head_dim); v = a.v_proj(x).view(n, a.num_key_value_heads, a.head_dim)
            if rope: q, k = apply_rotary_pos_emb(q, k, *rope)
            s.k[i][r, :, p] = k[:, :, 0].to(s.k.dtype); s.v[i][r, :, p] = v
            x = torch.nn.functional.scaled_dot_product_attention(q, s.k[i][:, :, :L], s.v[i][:, :, :L], attn_mask=mask, enable_gqa=True); m = l.scale_depth / len(lm.layers) ** .5 if l.use_mup else 1.; h = h + a.o_proj(x.reshape(n, -1)) * m; h = h + l.mlp(l.post_attention_layernorm(h)) * m
        s.p += 1; return lm.norm(h)
class Found(Exception): pass
@torch.inference_mode()
def record(jobs, done):
    """jobs: (name, text, seed). Calls done(name, sound, rate, seconds) as each one finishes."""
    t = VoxCPM.from_pretrained('/opt/models/VoxCPM2', load_denoiser=False, optimize=False, device='cpu').tts_model; ref = t.build_prompt_cache(prompt_text=REFT, prompt_wav_path=REF, reference_wav_path=REF); n = min(B, len(jobs)); jobs = list(jobs); mup = t.config.lm_config.scale_emb if t.config.lm_config.use_mup else 1.
    base, res = Cache(t.base_lm, n, 900), Cache(t.residual_lm, n, 900); row = [None] * n; H = torch.zeros(n, t.config.lm_config.hidden_size, dtype=torch.bfloat16); R = H.clone(); cond = None
    def ask(*a, **k): ask.a = a; raise Found
    t._inference = ask; span = torch.linspace(1, 0, STEPS + 1, dtype=torch.bfloat16); span = span + torch.cos(torch.pi / 2 * span) - 1 + span
    def start(r):
        nonlocal cond
        name, text, seed = jobs.pop(0)
        try: t.generate_with_prompt_cache(target_text=text, prompt_cache=ref, inference_timesteps=STEPS, cfg_value=CFG)
        except Found: pass
        x, xm, f, fm = ask.a; fe = t.enc_to_lm_proj(t.feat_encoder(f)); e, kv = t.base_lm(inputs_embeds=xm.unsqueeze(-1) * t.base_lm.embed_tokens(x) * mup + fm.unsqueeze(-1) * fe, is_causal=True); base.fill(r, kv)
        e = t.fsq_layer(e) * fm.unsqueeze(-1) + e * xm.unsqueeze(-1); H[r] = e[0, -1]; e, kv = t.residual_lm(inputs_embeds=t.fusion_concat_proj(torch.cat((e, fm.unsqueeze(-1) * fe), -1)), is_causal=True); res.fill(r, kv); R[r] = e[0, -1]
        if cond is None: cond = torch.zeros(n, *f.shape[2:], dtype=f.dtype)
        cond[r] = f[0, -1]; c = fm[0].nonzero()[-3:, 0]; row[r] = dict(name=name, seq=[f[0, i] for i in c], c=len(c), n=0, t=time.time(), max=min(900 - f.size(1), len(t.text_tokenizer(text)) * 6 + 10), g=torch.Generator().manual_seed(seed))
    for r in range(n): start(r)
    while any(row):
        z = torch.stack([torch.randn((t.feat_decoder.in_channels, t.patch_size), generator=w['g'], dtype=cond.dtype) if w else torch.zeros(t.feat_decoder.in_channels, t.patch_size, dtype=cond.dtype) for w in row])
        y = t.feat_decoder.solve_euler(x=z, t_span=span, mu=torch.cat((t.lm_to_dit_proj(H), t.res_to_dit_proj(R)), -1), cond=cond.transpose(1, 2).contiguous(), cfg_value=CFG).transpose(1, 2); cond = y.clone(); stop = t.stop_head(t.stop_actn(t.stop_proj(H))).argmax(-1); new = []
        for r, w in enumerate(row):
            if not w: base.p[r] = res.p[r] = 1; continue
            w['seq'].append(y[r]); w['n'] += 1
            if (w['n'] > 3 and stop[r] == 1) or w['n'] >= w['max']:
                s = t.audio_vae.decode(torch.cat(w['seq']).T[None].to(torch.float32))[0, 0, t.patch_size * t._decode_chunk_size * w['c']:]; done(w['name'], s.numpy(), t.sample_rate, time.time() - w['t']); row[r] = None; new.append(r)
        e = t.enc_to_lm_proj(t.feat_encoder(y.unsqueeze(1)))[:, 0]; H = t.fsq_layer(base.step(e)); R = res.step(t.fusion_concat_proj(torch.cat((H, e), -1)))
        for r in new:
            if jobs: start(r)
def main():
    L = {i: t for i, t, _ in LINES}; G = {g[0]: g for g in TOGETHER}; J = []
    for a in sys.argv[1:]: g, s = a.split(':'); J += [(k, int(s)) for k in (G if g == 'all' else [g])]
    J = [(k, s) for k, s in J if not os.path.exists(f'{O}/{k}_{s}.wav')]; J.sort(key=lambda j: (j[1], -sum(len(L[i]) for i in G[j[0]]))); torch.set_num_threads(int(os.environ.get('TH', 4)))
    def done(name, y, sr, sec): sf.write(f'{O}/{name}.part.wav', y, sr, subtype='FLOAT'); os.rename(f'{O}/{name}.part.wav', f'{O}/{name}.wav'); print('TAKE', name, round(len(y) / sr, 1), 's in', round(sec), flush=True)
    record([(f'{k}_{s}', spoken(' '.join(L[i] for i in G[k])), s * 100 + sum(map(ord, k))) for k, s in J], done)
if __name__ == '__main__': main()
