"""Shared projection for the Seattle map compiler. World axes: x east, z south, metres."""
import math, os
RAW = os.environ.get('RAW', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'raw'))
LAT0, LON0 = 47.6185, -122.353
MX = 111320 * math.cos(math.radians(LAT0)); MZ = 111190
HX, HZ = 5120, 8192          # half extents
FT = 0.3048
def xz(lon, lat): return (lon - LON0) * MX, -(lat - LAT0) * MZ
def lonlat(x, z): return LON0 + x / MX, LAT0 - z / MZ
