"""Fit the MediaPipe face mesh (468 vertices, Apache-2.0) to a portrait. -> npz of landmarks in portrait pixels."""
import sys, numpy as np, cv2, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions
img = cv2.cvtColor(cv2.imread(sys.argv[1]), cv2.COLOR_BGR2RGB); H, W = img.shape[:2]
lm = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
    base_options=BaseOptions(model_asset_path='face/face_landmarker.task'), num_faces=1))
r = lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(img)))
assert r.face_landmarks, 'no face found'
P = np.array([[q.x * W, q.y * H, q.z * W] for q in r.face_landmarks[0]], np.float32)
np.savez(sys.argv[2], lm=P, size=np.array([W, H]))
print('landmarks', P.shape, 'x', P[:, 0].min().round(), P[:, 0].max().round(), 'z', P[:, 2].min().round(), P[:, 2].max().round(), 'image', W, H)
if len(sys.argv) > 3:
    F = []
    for l in open('face/canonical_face_model.obj'):
        if l.startswith('f '): F.append([int(t.split('/')[0]) - 1 for t in l.split()[1:]])
    o = cv2.cvtColor(img, cv2.COLOR_RGB2BGR).copy()
    for t in F: cv2.polylines(o, [P[t, :2].astype(np.int32)], True, (0, 255, 0), 1)
    x0, y0 = P[:, :2].min(0).astype(int) - 60; x1, y1 = P[:, :2].max(0).astype(int) + 60
    cv2.imwrite(sys.argv[3], o[max(y0, 0):y1, max(x0, 0):x1])
