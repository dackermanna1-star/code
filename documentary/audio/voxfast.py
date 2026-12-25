"""VoxCPM2 on CPU: attend only over the filled part of the KV cache (upstream scans all 8192 slots)."""
import os, torch, torch.nn.functional as F
from voxcpm.modules.minicpm4 import model as M
def _step(self, hidden_states, position_emb, position_id, kv_cache):
    h=hidden_states
    b,_=h.size()
    q=self.q_proj(h).view(b,1,self.num_heads,self.head_dim).transpose(1,2)
    k=self.k_proj(h).view(b,1,self.num_key_value_heads,self.head_dim).transpose(1,2)
    v=self.v_proj(h).view(b,1,self.num_key_value_heads,self.head_dim).transpose(1,2)
    if position_emb is not None: q,k=M.apply_rotary_pos_emb(q,k,*position_emb)
    kc,vc=kv_cache; p=int(position_id)
    kc[:,:,p,:]=k.squeeze(2); vc[:,:,p,:]=v.squeeze(2)
    o=F.scaled_dot_product_attention(q.float(),kc[:,:,:p+1].float(),vc[:,:,:p+1].float(),enable_gqa=True).to(h.dtype)
    return self.o_proj(o.transpose(1,2).reshape(b,self.num_heads*self.head_dim))
for n in dir(M):
    c=getattr(M,n)
    if isinstance(c,type) and hasattr(c,"forward_step") and "Attention" in n: c.forward_step=_step
from voxcpm import VoxCPM
def load():
    return VoxCPM.from_pretrained(os.environ.get("DOC_WORK",".")+"/models/VoxCPM2",load_denoiser=False,optimize=False)
