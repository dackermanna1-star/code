"""Design the narrator's voice from a written description (VoxCPM2). The clip it writes is the only thing the narration is modelled on."""
import os, random, numpy as np, soundfile as sf, torch; from voxcpm import VoxCPM
WHO = "A Dutch man in his early fifties with a deep, warm, slightly husky voice and a light Dutch accent, telling a friend something that has been on his mind, late in the evening. Calm, flowing everyday speech, expressive and sincere, close to the microphone"
SAYS = "So, I missed a train once. Nothing dramatic, I was just late. And I stood there on the platform, a bit annoyed, and thought, well, that's that. But you know, it's a funny thing. You never find out what was on the other one, do you?"
if __name__ == '__main__':
    torch.set_num_threads(4); m = VoxCPM.from_pretrained('/opt/models/VoxCPM2', load_denoiser=False, optimize=False, device='cpu'); torch.manual_seed(4); np.random.seed(4); random.seed(4)
    sf.write(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../audio/voice_reference.wav'), m.generate(text=f'({WHO}){SAYS}', cfg_value=2.0, inference_timesteps=10), m.tts_model.sample_rate)
