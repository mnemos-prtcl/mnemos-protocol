# raw FLUX renders -> site images
cd "$(dirname "$0")"
for n in owl scribe themis seal chronos janus; do [ -f raw/$n.png ] && python3 halftone.py raw/$n.png ../web/img/$n.jpg 5 1.1; done
[ -f raw/column.png ] && python3 halftone.py raw/column.png ../web/img/column.jpg 5 1.0 light
[ -f raw/hand.png ] && python3 halftone.py raw/hand.png ../web/img/hand.jpg 5 1.0 light
python3 -c "
from PIL import Image
im=Image.open('raw/hero.png').convert('L'); im.resize((768,int(768*im.height/im.width)),Image.LANCZOS).save('../web/img/bust.png')"
