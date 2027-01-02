import mediapipe as mp, numpy as np, cv2
from mediapipe.tasks.python import vision, BaseOptions
_d=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path="/root/nyc/m/face_landmarker.task"),num_faces=1,min_face_detection_confidence=.15,min_face_presence_confidence=.1))
OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185]
EYEL=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246]; EYER=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]
def landmarks(rgb):
    """468+ points in pixels, or None. Tries the upper part enlarged first because drawn faces are small in frame."""
    h,w=rgb.shape[:2]
    for (x0,y0,x1,y1) in [(0,0,w,h),(int(w*.15),0,int(w*.85),int(h*.55)),(0,0,w,int(h*.6)),(int(w*.25),0,int(w*.8),int(h*.45))]:
        c=rgb[y0:y1,x0:x1]; s=900/max(c.shape[:2]); c=cv2.resize(c,None,fx=s,fy=s)
        r=_d.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(c)))
        if r.face_landmarks: return np.array([[p.x*(x1-x0)+x0,p.y*(y1-y0)+y0] for p in r.face_landmarks[0]])
    return None
