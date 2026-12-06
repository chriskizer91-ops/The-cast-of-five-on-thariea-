"""Read and write young Pip's 'PIPB' mesh files (the format Pip the Cartographer's lowbake.py writes).

'PIPB', uint32 part count, then per part: name (8 bytes), uint32 vertex count, uint32 triangle count,
positions int16 x3 (1/8192 m, relative to the part's joint pivot), uv uint16 x2 (v already flipped for three.js), indices uint16 x3.
"""
import struct
import numpy as np


def read(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'PIPB'
    n = struct.unpack('<I', b[4:8])[0]; o = 8; parts = {}
    for _ in range(n):
        name = b[o:o + 8].rstrip(b'\0').decode(); o += 8
        nv, nt = struct.unpack('<II', b[o:o + 8]); o += 8
        P = np.frombuffer(b[o:o + nv * 6], '<i2').reshape(-1, 3).astype(np.float64) / 8192; o += nv * 6
        UV = np.frombuffer(b[o:o + nv * 4], '<u2').reshape(-1, 2).astype(np.float64) / 65535; o += nv * 4
        F = np.frombuffer(b[o:o + nt * 6], '<u2').reshape(-1, 3).astype(np.int64); o += nt * 6
        parts[name] = dict(v=P, uv=UV, f=F)
    return parts


def write(path, parts):
    blob = [b'PIPB', struct.pack('<I', len(parts))]
    for name, p in parts.items():
        P, UV, F = p['v'], p['uv'], p['f']
        assert len(P) < 65536
        blob += [name.encode().ljust(8, b'\0'), struct.pack('<II', len(P), len(F)),
                 np.round(np.asarray(P) * 8192).astype('<i2').tobytes(),
                 np.round(np.clip(UV, 0, 1) * 65535).astype('<u2').tobytes(),
                 np.asarray(F).astype('<u2').tobytes()]
    open(path, 'wb').write(b''.join(blob))


def tris(parts):
    return sum(len(p['f']) for p in parts.values())
