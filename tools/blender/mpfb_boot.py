"""Boot MPFB inside the headless `bpy` module (see tools/README.md)."""
import bpy, os, addon_utils
bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
from bl_ext.user_default.mpfb.services.locationservice import LocationService
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.faceservice import FaceService
from bl_ext.user_default.mpfb.services.exportservice import ExportService
from bl_ext.user_default.mpfb.services.objectservice import ObjectService
UD = LocationService.get_user_data()
SD = LocationService.get_mpfb_data('targets')

def asset(kind, name):
    d = os.path.join(UD, kind, name)
    for f in sorted(os.listdir(d)):
        if f.endswith('.mhclo'):
            return os.path.join(d, f)
    raise FileNotFoundError(d)

def skin(name):
    d = os.path.join(UD, 'skins', name)
    return os.path.join(d, [f for f in sorted(os.listdir(d)) if f.endswith('.mhmat')][0])

def target(name):
    for root, _, fs in os.walk(SD):
        for f in fs:
            if f.split('.')[0] == name:
                return os.path.join(root, f)
    raise FileNotFoundError(name)
