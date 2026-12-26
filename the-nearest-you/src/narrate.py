"""Record the narration (Chatterbox, speaking with the designed voice in ../audio/voice_reference.wav). Lines that belong together are
spoken in one go, at the speaker's own pace. Several passages are spoken side by side; the result is then rendered to sound.
  python narrate.py <group>:<seed> ...      a group goes by its first line; 'all:<seed>' records every group
  SPEAK=1 stops after the speech tokens, which already fix words and pace, so that slow or rushed readings need not be rendered"""
import sys, os, json, time, torch, soundfile as sf; from chatterbox.tts import ChatterboxTTS, punc_norm, drop_invalid_tokens
from script import LINES, TOGETHER, spoken
REF = os.environ.get('REF') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../audio/voice_reference.wav')
O = os.environ.get('OUT', '/opt/work/takes2'); LIVELY = float(os.environ.get('LIVELY', .5)); CFG = float(os.environ.get('CFG', .4)); TEMP = .8; B = int(os.environ.get('B', 8)); os.makedirs(O, exist_ok=True); F32, F16 = torch.float32, torch.bfloat16
class Talker:
    """The speech-token model with one cache row per passage (and one for its text-free twin), each at its own position."""
    def __init__(s, m, n):
        s.t = m.t3; s.m = m; s.l = s.t.tfmr.to(F16); c = s.l.config; s.k, s.v = torch.zeros(2, c.num_hidden_layers, 2 * n, c.num_attention_heads, 1100, c.head_dim, dtype=F16); s.p = torch.zeros(2 * n, dtype=torch.long)
    def start(s, r, text):
        h = s.t.hp; x = s.m.tokenizer.text_to_tokens(punc_norm(text)); x = torch.nn.functional.pad(torch.nn.functional.pad(torch.cat([x, x]), (1, 0), value=h.start_text_token), (0, 1), value=h.stop_text_token).long()
        e, _ = s.t.prepare_input_embeds(t3_cond=s.m.conds.t3, text_tokens=x, speech_tokens=h.start_speech_token * torch.ones_like(x[:, :1]), cfg_weight=CFG); b = s.emb(torch.full((2,), h.start_speech_token), torch.zeros(2, dtype=torch.long)); o = s.l(inputs_embeds=torch.cat([e, b[:, None]], 1).to(F16), use_cache=True); L = o.last_hidden_state.size(1)
        for i in range(len(s.l.layers)): k, v = o.past_key_values[i][:2]; s.k[i, 2 * r:2 * r + 2, :, :L] = k; s.v[i, 2 * r:2 * r + 2, :, :L] = v
        s.p[2 * r:2 * r + 2] = L; return s.t.speech_head(o.last_hidden_state[:, -1].to(F32))
    def emb(s, tok, i): return s.t.speech_emb(tok) + s.t.speech_pos_emb.emb(i)
    def step(s, h):
        p = s.p; n = len(p); r = torch.arange(n); L = int(p.max()) + 1; mask = (torch.arange(L)[None] <= p[:, None])[:, None, None]; h = h.to(F16); cos, sin = [x[:, 0, None, None].to(F32) for x in s.l.rotary_emb(h, p[:, None])]
        turn = lambda x: (x.to(F32) * cos + torch.cat((-x[..., x.size(-1) // 2:], x[..., :x.size(-1) // 2]), -1).to(F32) * sin).to(F16)
        for i, l in enumerate(s.l.layers):
            a = l.self_attn; x = l.input_layernorm(h); q, k, v = [f(x).view(n, -1, 1, a.head_dim) for f in (a.q_proj, a.k_proj, a.v_proj)]; s.k[i][r, :, p] = turn(k)[:, :, 0]; s.v[i][r, :, p] = v[:, :, 0]
            h = h + a.o_proj(torch.nn.functional.scaled_dot_product_attention(turn(q), s.k[i][:, :, :L], s.v[i][:, :, :L], attn_mask=mask).reshape(n, -1)); h = h + l.mlp(l.post_attention_layernorm(h))
        s.p += 1; return s.t.speech_head(s.l.norm(h).to(F32))
def pick(z, said, g):
    """Same choice the original makes: guided by the text, no stuck repeats, unlikely sounds left out, then by chance."""
    z = z[0] + CFG * (z[0] - z[1]); u = torch.tensor(sorted(set(said))); z = z.clone(); z[u] = torch.where(z[u] < 0, z[u] * 1.2, z[u] / 1.2); q = torch.softmax(z / TEMP, -1); q = torch.where(q < .05 * q.max(), 0., q); return int(torch.multinomial(q / q.sum(), 1, generator=g))
@torch.inference_mode()
def record(m, jobs):
    """jobs: (name, text, seed). Yields (name, speech tokens) as each one is finished."""
    n = min(B, len(jobs)); jobs = list(jobs); T = Talker(m, n); row = [None] * n; Z = torch.zeros(2 * n, T.t.speech_head.out_features); bos, eos = T.t.hp.start_speech_token, T.t.hp.stop_speech_token
    def start(r): name, text, seed = jobs.pop(0); Z[2 * r:2 * r + 2] = T.start(r, text); row[r] = dict(name=name, said=[bos], g=torch.Generator().manual_seed(seed))
    for r in range(n): start(r)
    while any(row):
        for r in range(n):
            while row[r]:
                w = row[r]; k = pick(Z[2 * r:2 * r + 2], w['said'], w['g']); w['said'].append(k)
                if k != eos and len(w['said']) < 850: break
                yield w['name'], torch.tensor(w['said'][1:]); row[r] = None
                if jobs: start(r)
        if not any(row): break
        tok = torch.tensor([w['said'][-1] if w else 0 for w in row]).repeat_interleave(2); i = torch.tensor([len(w['said']) - 1 if w else 0 for w in row]).repeat_interleave(2)
        for r, w in enumerate(row):
            if not w: T.p[2 * r:2 * r + 2] = 1
        Z = T.step(T.emb(tok, i))
def sound(m, name, tok):
    f = f'{O}/{name}'; torch.manual_seed(1); x = drop_invalid_tokens(tok); x = x[x < 6561]; w, _ = m.s3gen.inference(speech_tokens=x, ref_dict=m.conds.gen); w = m.watermarker.apply_watermark(w[0].detach().numpy(), sample_rate=m.sr); sf.write(f + '.part.wav', w, m.sr, subtype='FLOAT'); os.rename(f + '.part.wav', f + '.wav'); print('TAKE', name, round(len(w) / m.sr, 1), 's', flush=True)
def work(m, q):
    torch.set_num_threads(1)
    with torch.inference_mode():
        for name, tok in iter(q.get, None): sound(m, name, torch.tensor(tok))
def main():
    L = {i: t for i, t, _ in LINES}; G = {g[0]: g for g in TOGETHER}; J = []; th = int(os.environ.get('TH', 4)); torch.set_num_threads(1)
    for a in sys.argv[1:]: g, s = a.split(':'); J += [(k, int(s)) for k in (G if g == 'all' else [g])]
    J = [(k, s) for k, s in J if not os.path.exists(f'{O}/{k}_{s}.wav')]; J.sort(key=lambda j: (j[1], -sum(len(L[i]) for i in G[j[0]]))); m = ChatterboxTTS.from_local('/opt/models/chatterbox', 'cpu'); m.prepare_conditionals(REF, exaggeration=LIVELY); tk = lambda n: f'{O}/{n}.tokens.json'; R = [(n, json.load(open(tk(n)))) for n in (f'{k}_{s}' for k, s in J) if os.path.exists(tk(n))]; J = [j for j in J if not os.path.exists(tk('%s_%d' % j))]
    mp = torch.multiprocessing.get_context('fork'); q = mp.Queue(); kid = [mp.Process(target=work, args=(m, q)) for _ in range(th)]; [p.start() for p in kid]; torch.set_num_threads(th); t = time.time()      # the helpers split off before the model has started any threads
    for name, tok in record(m, [(f'{k}_{s}', spoken(' '.join(L[i] for i in G[k])), s * 100 + sum(map(ord, k))) for k, s in J]) if J else []: R.append((name, tok.tolist())); json.dump(R[-1][1], open(tk(name), 'w')); print('SPOKEN', name, round(len(tok) / 25, 1), 's at', round(time.time() - t), flush=True)
    if os.environ.get('SPEAK'): R = []
    for r in sorted(R, key=lambda r: -len(r[1])) + [None] * th: q.put(r)
    [p.join() for p in kid]; print('DONE', round(time.time() - t), 's', flush=True)
if __name__ == '__main__': main()
