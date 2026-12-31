"""Run big models quickly on a CPU without AMX: int8 (VNNI) linear layers for the heavy lifting, everything else in float32."""
import torch, torch.nn as nn, torch.nn.functional as F
import os; torch.backends.quantized.engine=os.environ.get('QENG','onednn')
AMX='amx_tile' in open('/proc/cpuinfo').read()
class QLin(nn.Module):
    def __init__(s,l):
        super().__init__(); w=l.weight.detach().float(); sc=(w.abs().amax(1)/127).clamp(min=1e-8).double(); q=torch.quantize_per_channel(w,sc,torch.zeros(len(sc),dtype=torch.long),0,torch.qint8); s.p=torch.ops.quantized.linear_prepack(q,l.bias.detach().float() if l.bias is not None else None); s.in_features,s.out_features=l.in_features,l.out_features
    def forward(s,x): return torch.ops.quantized.linear_dynamic(x.float().contiguous(),s.p,False)
class FLin(nn.Module):
    """keeps bf16 weights in memory, computes in exact float32"""
    def __init__(s,l): super().__init__(); s.weight=l.weight; s.bias=l.bias; s.in_features,s.out_features=l.in_features,l.out_features
    def forward(s,x): return F.linear(x.float(),s.weight.float(),None if s.bias is None else s.bias.float())
def trim(): import ctypes; ctypes.CDLL('libc.so.6').malloc_trim(0)
def swap(m,cls,skip=()):
    n=0
    for name,c in list(m.named_modules()):
        for k,l in list(c.named_children()):
            full=f'{name}.{k}' if name else k
            if type(l) is nn.Linear and not any(q in full for q in skip): setattr(c,k,cls(l)); l.weight=None if cls is QLin else l.weight; n+=1; n%12 or trim()
    return n
def floats(m,keep=(FLin,)):
    for c in m.modules():
        if isinstance(c,keep): continue
        for k,p in list(c._parameters.items()):
            if p is not None and p.dtype==torch.bfloat16: c._parameters[k]=nn.Parameter(p.data.float(),requires_grad=False)
        for k,b in list(c._buffers.items()):
            if b is not None and b.dtype==torch.bfloat16: c._buffers[k]=b.float()
    return m
def int8(m,skip=()): n=swap(m,QLin,skip); floats(m); return n
def exact(m,skip=()): n=swap(m,FLin,skip); floats(m); return n
