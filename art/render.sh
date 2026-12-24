P=.venv/bin/python
$P bake.py; $P desk.py 512 100 env
$P desk.py 1350 48 shadow && mv desk_shadow.png s_with.png; $P desk.py 1350 48 desk && mv desk_desk.png s_without.png
$P desk.py 7020 32 detail; $P desk.py 3600 32 desk; echo ALLDONE
