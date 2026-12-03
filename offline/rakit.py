"""Jalankan dari direktori mana pun untuk membuat ulang HTML mandiri."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
web=root/'docs'
html=(web/'index.html').read_text(encoding='utf-8')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(web/'style.css').read_text(encoding='utf-8')+'</style>')
awal=html.index('<script src="config.js">')
akhir=html.index('</body>')
scripts=[web/'data.js',root/'offline/model.js',root/'offline/adapter.js',web/'app.js']
html=html[:awal]+''.join('<script>\n'+f.read_text(encoding='utf-8')+'\n</script>\n' for f in scripts)+html[akhir:]
(root/'Loket-Offline.html').write_text(html,encoding='utf-8')
