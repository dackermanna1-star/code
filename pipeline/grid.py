"""Shared world grid. All coordinates are EPSG:6677 metres (true 1:1 scale)."""
TX0, TX1, TY0, TY1 = -82, 14, -58, -10      # 1 km tiles, [x0,x1) x [y0,y1)
STEP = 10                                     # terrain sample spacing, m
NX, NY = (TX1 - TX0) * 1000 // STEP + 1, (TY1 - TY0) * 1000 // STEP + 1
