# blender -b --factory-startup --python tools/blender/build.py -- <out folder> [model …]
import sys, os, importlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
args = sys.argv[sys.argv.index('--') + 1:]
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
for name in [a for a in args[1:] if a[0] != '-']:
    t = time.time()
    importlib.import_module(name).make(args[0])
    print('TIME', name, round(time.time() - t, 1), 's')
