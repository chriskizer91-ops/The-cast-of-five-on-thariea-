"""The figure cut from the grey sheet -> <name>/out/mask.png (white = the character). Everything else measures against it."""
from sheet import *
bg = np.median(im[:20, :20].reshape(-1, 3), 0); d = np.abs(im.astype(int) - bg).sum(2); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
m = ((d > 40) | (hsv[..., 1] > 50)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
cv2.imwrite(out('mask.png'), m * 255)
