"""Cuts the hands, the stones and the leather out of the knapping footage (SAM 2.1 small, Apache 2.0), so that the patio behind them can go dark.

usage: matte.py FRAMES_DIR MODEL_DIR OUT SEGMENT...        masks: blue = hands, green = stones, red = leather
"""
import sys, os, cv2, numpy as np, torch, time
from transformers import Sam2VideoModel, Sam2VideoProcessor
D, M, O = sys.argv[1:4]; STEP = int(os.environ.get("STEP", 3))       # the frames between are filled in by following the picture (see hands.py)
torch.set_num_threads(int(os.environ.get("THREADS", 3)))
SEG = dict(a=(1, 212, [([(860, 370), (1060, 380), (600, 850)], []), ([(1420, 960), (1310, 725)], [(1350, 800)]), ([(860, 520), (900, 660)], []), ([(1350, 780)], [(1420, 960)]), ([(1150, 600), (1350, 450), (1100, 850)], [(900, 960)])]),
           c=(800, 978, [([(820, 480), (560, 840)], []), ([(1240, 740), (1040, 660), (1400, 1030)], [(1310, 920)]), ([(910, 580), (940, 700)], []), ([(1100, 780)], [(1240, 740)]), ([(1080, 460), (920, 840)], [(840, 980)])]),
           d=(1276, 1450, [([(680, 460), (420, 820)], []), ([(1150, 760), (1240, 1020)], [(1190, 940)]), ([(940, 400), (905, 690)], []), ([(1050, 650)], [(1150, 760)]), ([(860, 240), (1200, 360), (880, 810)], [(700, 900)])]),
           e=(884, 979, [([(640, 560), (507, 787)], []), ([(1280, 827), (1347, 573), (1413, 1040)], [(1360, 980)]), ([(853, 533), (733, 573)], []), ([(1240, 600)], [(1200, 690)]), ([(1040, 347), (1200, 400), (933, 800)], [(987, 907)])]),
           b=(255, 400, [([(760, 800), (590, 960)], []), ([(1240, 800), (1130, 560)], [(1280, 960)]), ([(880, 500)], []), ([(1140, 680)], [(1240, 800)]), ([(1280, 500), (1000, 840)], [(900, 940)])]))
m = Sam2VideoModel.from_pretrained(M).eval(); p = Sam2VideoProcessor.from_pretrained(M); os.makedirs(O, exist_ok=True)
for s in sys.argv[4:]:
    a, b, obj = SEG[s]; idx = list(range(a, b, STEP)); fr = [cv2.imread(f"{D}/{i:05d}.jpg")[..., ::-1].copy() for i in idx]; t0 = time.time()
    ses = p.init_video_session(video=fr, inference_device="cpu", processing_device="cpu", video_storage_device="cpu", dtype=torch.float32); ids = [1, 2, 3, 4, 5]
    p.add_inputs_to_inference_session(inference_session=ses, frame_idx=0, obj_ids=ids, input_points=[[[list(map(float, q)) for q in pos + neg] for pos, neg in obj]] if len({len(x) + len(y) for x, y in obj}) == 1 else [[(lambda L: L + [[0.0, 0.0]] * (5 - len(L)))([list(map(float, q)) for q in pos + neg]) for pos, neg in obj]], input_labels=[[(lambda L: L + [-10] * (5 - len(L)))([1] * len(pos) + [0] * len(neg)) for pos, neg in obj]])
    with torch.inference_mode():
        m(inference_session=ses, frame_idx=0)
        for out in m.propagate_in_video_iterator(ses):
            q = p.post_process_masks([out.pred_masks], original_sizes=[[1080, 1920]], binarize=False)[0][:, 0].sigmoid().numpy(); order = list(ses.obj_ids); g = lambda i: q[order.index(i)]; im = np.stack([np.maximum(g(1), g(2)), np.maximum(g(3), g(4)), g(5)], -1); cv2.imwrite(f"{O}/{idx[out.frame_idx]:05d}.png", (im * 255).astype(np.uint8))
            if out.frame_idx % 10 == 0: print(s, out.frame_idx, "%.0f s" % (time.time() - t0), flush=True)
    del ses
