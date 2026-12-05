import sys, numpy as np
from scipy.io import wavfile
from silero_vad import load_silero_vad, get_speech_timestamps
m = load_silero_vad(onnx=True)
for f in sys.argv[1:]:
    sr, x = wavfile.read(f); x = x.astype(np.float32) / 32768
    import torch
    ts = get_speech_timestamps(torch.from_numpy(x), m, sampling_rate=16000, threshold=0.5, min_speech_duration_ms=200, return_seconds=True)
    print(f.split('/')[-1][:8], [(round(t['start'],2), round(t['end'],2)) for t in ts])
