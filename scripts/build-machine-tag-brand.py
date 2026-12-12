from pathlib import Path
import base64
out=Path(__file__).resolve().parents[1]/'public'/'machine-tags'
def encoded(name):return 'data:image/png;base64,'+base64.b64encode((out/name).read_bytes()).decode()
logo=encoded('emblem-print.png')
white=encoded('emblem-white.png') if (out/'emblem-white.png').exists() else logo
for name,color,emblem in [('brand-horizontal.svg','#050b13',logo),('brand-white.svg','#ffffff',white)]:
 svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="432" viewBox="0 0 1000 240"><image href="{emblem}" x="0" y="0" width="300" height="240" preserveAspectRatio="xMidYMid meet"/><text x="305" y="130" font-family="Arial,sans-serif" font-style="italic" font-weight="900" font-size="101" textLength="665" lengthAdjust="spacingAndGlyphs" fill="{color}">M.André <tspan fill="#0874ba">Tools</tspan></text><path d="M308 187H366M916 187H977" stroke="#14699e" stroke-width="3"/><text x="392" y="200" font-family="Arial,sans-serif" font-weight="700" font-size="35" letter-spacing="7" fill="{color}">FERRAMENTARIA</text></svg>'
 (out/name).write_text(svg,encoding='utf-8')
vertical=f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="960" viewBox="0 0 500 535"><image href="{logo}" x="10" y="0" width="480" height="355" preserveAspectRatio="xMidYMid meet"/><text x="10" y="429" font-family="Arial,sans-serif" font-style="italic" font-weight="900" font-size="72" textLength="480" lengthAdjust="spacingAndGlyphs" fill="#050b13">M.André <tspan fill="#0874ba">Tools</tspan></text><path d="M15 476H60M440 476H485" stroke="#14699e" stroke-width="2"/><text x="78" y="485" font-family="Arial,sans-serif" font-weight="700" font-size="24" letter-spacing="4" fill="#050b13">FERRAMENTARIA</text></svg>'
(out/'brand-vertical.svg').write_text(vertical,encoding='utf-8')
stacked=f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100" viewBox="0 0 500 610"><image href="{logo}" x="10" y="0" width="480" height="355" preserveAspectRatio="xMidYMid meet"/><text x="25" y="432" font-family="Arial,sans-serif" font-style="italic" font-weight="900" font-size="91" textLength="450" lengthAdjust="spacingAndGlyphs" fill="#050b13">M.André</text><text x="125" y="525" font-family="Arial,sans-serif" font-style="italic" font-weight="900" font-size="91" textLength="250" lengthAdjust="spacingAndGlyphs" fill="#0874ba">Tools</text><path d="M15 560H60M440 560H485" stroke="#14699e" stroke-width="2"/><text x="78" y="570" font-family="Arial,sans-serif" font-weight="700" font-size="24" letter-spacing="4" fill="#050b13">FERRAMENTARIA</text></svg>'
(out/'brand-stacked.svg').write_text(stacked,encoding='utf-8')
print('Logos geradas com emblemas incorporados: horizontal, branca, vertical e empilhada.')
