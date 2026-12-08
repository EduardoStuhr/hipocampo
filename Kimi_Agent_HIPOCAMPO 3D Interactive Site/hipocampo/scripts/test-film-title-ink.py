"""Measure Aquiline ink against clipping ancestors and capture reference views."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
WIDTHS=[(320,568),(360,800),(375,667),(390,844),(393,852),(430,932),(767,1024),(768,1024),(769,1024),(1024,768),(1280,720),(1366,768),(1440,900),(1920,1080)]
SLUGS=['ioio','marta-clarisse','jo','tereza','neuza']
BASE=os.getenv('BASE_URL','http://127.0.0.1:4173')
OUT=Path(os.getenv('TITLE_EVIDENCE','artifacts/retorno/editorial'))
OUT.mkdir(exist_ok=True,parents=True)
MEASURE="""e=>{
 const ctx=document.createElement('canvas').getContext('2d')
 const css=getComputedStyle(e)
 ctx.font=[css.fontWeight,css.fontSize,css.fontFamily].join(' ')
 const range=document.createRange()
 const node=e.firstChild
 const result={title:e.textContent,font:css.fontFamily,left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity,clips:[]}
 for(let i=0;i<node.length;i++){
   const char=node.data[i]
   if(!char.trim())continue
   range.setStart(node,i)
   range.setEnd(node,i+1)
   const box=range.getBoundingClientRect(), ink=ctx.measureText(char)
   const baseline=box.top+ink.fontBoundingBoxAscent
   result.left=Math.min(result.left,box.left-ink.actualBoundingBoxLeft)
   result.right=Math.max(result.right,box.left+ink.actualBoundingBoxRight)
   result.top=Math.min(result.top,baseline-ink.actualBoundingBoxAscent)
   result.bottom=Math.max(result.bottom,baseline+ink.actualBoundingBoxDescent)
 }
 for(let a=e;a;a=a.parentElement){
   const st=getComputedStyle(a), b=a.getBoundingClientRect()
   if(a.matches('.opening') || ['clip','hidden'].includes(st.overflowX) || ['clip','hidden'].includes(st.overflowY)){
      const x=(a.matches('.opening') || ['clip','hidden'].includes(st.overflowX))?Math.min(result.left-b.left,b.right-result.right):null
      const y=(a.matches('.opening') || ['clip','hidden'].includes(st.overflowY))?Math.min(result.top-b.top,b.bottom-result.bottom):null
      result.clips.push([a.className||a.tagName,x,y])
   }
 }
 return result
}"""
def verify_ink(data, viewport, slug, context):
    assert data["font"].startswith("AquilineTwo"), data
    # Range provides line positions while canvas measures the actual glyph ink,
    # including negative bearings. Screenshots cover subpixel and kerning effects.
    assert all(value is None or value >= 2 for _, *margins in data["clips"] for value in margins), (
        viewport, slug, context, data
    )


with sync_playwright() as pw:
    engine=os.getenv('TEST_ENGINE','chromium')
    b=getattr(pw,engine).launch(executable_path=os.getenv('CHROMIUM_PATH') if engine=='chromium' else None)
    for w,h in WIDTHS:
        p=b.new_page(viewport={'width':w,'height':h}, is_mobile=w<=768, has_touch=w<=768)
        errors = []
        p.on('pageerror', lambda error: errors.append(str(error)))
        p.goto(BASE+'/#galeria-ioio',wait_until='domcontentloaded')
        p.locator('.film-caption h3 a').first.wait_for(state='attached')
        p.evaluate('document.fonts.ready')
        assert p.evaluate("document.fonts.check('32px AquilineTwo') && [...document.fonts].some(f => f.family === 'AquilineTwo' && f.status === 'loaded')")
        p.keyboard.press("Escape")
        for slug in SLUGS:
            card=p.locator(f'.film-spread[data-slug="{slug}"]')
            card.locator('h3 a').wait_for(state='attached')
            link = card.locator('.film-explore')
            assert link.evaluate("""e=>e.textContent === 'Explorar fotofilme' && !e.childElementCount &&
      e.getAttribute('href') === '/fotofilmes/' + e.closest('article').dataset.slug &&
      getComputedStyle(e).fontFamily.includes('SquidBoy') &&
      getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)' &&
      getComputedStyle(e).backgroundImage === 'none' &&
      getComputedStyle(e).textDecorationLine === 'underline' &&
      getComputedStyle(e, '::before').content === 'none' &&
      getComputedStyle(e, '::after').content === 'none' && e.offsetHeight >= 48""")
            if w in (390,1366):
                    p.evaluate("""slug=>{const target=document.getElementById('galeria-'+slug);const pos=scrollY+target.getBoundingClientRect().top-(innerWidth<=768?85:0);__hipocampoLenis.resize();__hipocampoLenis.scrollTo(pos,{immediate:true,force:true});}""",slug)
                    if w>768:p.wait_for_function("slug => !document.querySelector('[data-slug='+slug+']').inert",arg=slug)
                    p.wait_for_function("""slug => {
        const title = document.querySelector(`[data-slug="${slug}"] h3`).getBoundingClientRect()
        return title.top >= 0 && title.bottom <= innerHeight
      }""", arg=slug)
                    p.screenshot(path=OUT/f'{engine}-home-{w}-{slug}.jpg', quality=76)
            data=card.locator('h3 a').evaluate(MEASURE)
            verify_ink(data, (w,h), slug, 'Home')
            print('home',w,slug,json.dumps(data),flush=True)
        for slug in SLUGS:
            p.goto(BASE+f'/fotofilmes/{slug}/',wait_until='domcontentloaded')
            p.evaluate('document.fonts.ready')
            assert p.evaluate("[...document.fonts].some(f => f.family === 'AquilineTwo' && f.status === 'loaded')")
            title=p.locator('.opening h1')
            data=title.evaluate(MEASURE)
            verify_ink(data, (w,h), slug, 'individual')
            print('detail',w,slug,json.dumps(data),flush=True)
            if w in (390,1366):
                p.locator('.opening').screenshot(path=OUT/f'{engine}-hero-{w}-{slug}.jpg',quality=76)
                if slug == 'tereza':
                    p.screenshot(path=OUT/f'{engine}-close-{w}-tereza.png', clip={
                        'x': 0, 'y': 0, 'width': min(w, data['right'] + 15), 'height': data['bottom'] + 15
                    })
        assert not errors, errors
        p.close()
    b.close()
