"""Explicitly sync the two local Next apps and the Node proxy copies."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
service = root / 'assistant-service'
for relative in ['threestar-events/lib/assistant-proxy.cjs', 'moments-server/src/live/assistant-proxy.cjs']:
    (root / relative).write_bytes((service / 'proxy.cjs').read_bytes())
for app, brand, src in [('site','inmoment',''), ('frameflix-reference','frameflix','src/')]:
    target = Path('D:/GPT Astra/Agency Website') / app
    route = target / src / 'app/assistant/[...path]/route.ts'
    route.parent.mkdir(parents=True, exist_ok=True)
    route.write_text((service/'adapters/next-route.ts').read_text().replace('__BRAND__',brand),encoding='utf8')
    layout = target / src / 'app/(frontend)/layout.tsx'
    text = layout.read_text(encoding='utf8')
    if 'src="/assistant/widget.js"' not in text:
        text = 'import Script from "next/script";\n' + text
        text = text.replace('</body>', '<Script src="/assistant/widget.js" strategy="lazyOnload" />\n      </body>')
        layout.write_text(text,encoding='utf8')
for relative in ['threestar-events/index.html', 'moments-server/live-public/index.html']:
    target = root / relative
    text = target.read_text(encoding='utf8')
    if 'src="/assistant/widget.js"' not in text:
        target.write_text(text.replace('</body>', '<script defer src="/assistant/widget.js"></script></body>'),encoding='utf8')
