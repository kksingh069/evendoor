# How the pictures are made

Everything is our own work, made with free tools. No photos or models from other people are used.

1. `key.py` models the brass key in Blender and gives it its worn surface.
2. `paper.py` prints and ages the sample agreement. The names and amounts are invented.
3. `desk.py <width> <samples> <mode>` builds the desk and renders it.
   Modes: `desk`, `detail` (close-up), `shadow` (the key's shadow only), `env` (what the key reflects), `full` (all, for checking).
4. `bake.py` turns the key's surface into pictures the browser can use.
5. `door.py <leaf|frame|lock|full> <pixels per cm> <samples>` builds the painted door and its lock.
6. `wallmaps.py` works out the wall's colour and height: nail hole, faded paint, broken plaster. `wall.py` lights it,
   and also takes the flash photo from "move-in day" (`print`).
7. `pack.py` shrinks everything into `web/public/real`.

Needs Python 3.13 with `bpy` 5.3, `opencv-python-headless`, `pillow` and `fonttools`. The scripts expect to
run in `/home/claude/evendoor-art`; change that path at the top of each file to use another folder.
`render.sh`, `render-door.sh` and `render-wall.sh` run it all in about 90 minutes on 2 processor cores. Before `pack.py`, read `desk_env.exr` into
`env.npy` with Blender and shrink the key: `npx @gltf-transform/cli meshopt key.glb key-small.glb --level medium`.
