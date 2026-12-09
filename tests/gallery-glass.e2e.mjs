import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, appType: 'custom', server: { host: '127.0.0.1', port: 0, hmr: false } });
server.middlewares.use('/__gallery_glass', (_, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>:root{--surface:#ddd;--paper-pure:white;--ink:#181818;--ink-muted:#666}.gallery-tabs{width:160px}</style>
    <main id="app"><header class="gallery-header"><div id="back"></div><div class="gallery-tabs"></div><div id="upload"></div></header>
    <section data-private><span>private-gallery-boundary-sentinel</span><img alt=""><video></video><canvas></canvas></section></main>`);
});
let browser;
try {
  await server.listen();
  const useWebKit = process.env.QUIET_ROOM_TEST_BROWSER === 'webkit';
  browser = useWebKit ? await webkit.launch() : await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : process.env.CI ? {} : { channel: 'chrome' });
  for (const fallback of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/__gallery_glass');
    await page.evaluate(async (fallback) => {
      const observed = [];
      window.glassTest = { observed, selected:'images', uploads:0, paints:0 };
      const canvasPrototype = CanvasRenderingContext2D.prototype;
      const draw = canvasPrototype.drawImage, fill = canvasPrototype.fillText;
      canvasPrototype.drawImage = function (source, ...args) {
        if (source instanceof Element && source.closest('[data-private]')) observed.push('private media read');
        return draw.call(this,source,...args);
      };
      canvasPrototype.fillText = function (text,...args) {
        if (text.includes('private-gallery')) observed.push('private text painted');
        if (text === '相册' || text === '文件') window.glassTest.paints++;
        return fill.call(this,text,...args);
      };
      const context = HTMLCanvasElement.prototype.getContext;
      if (fallback) HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : context.call(this,type,...args);
      };
      const controls = await import('/src/gallery-glass/controls.ts');
      const tabs = controls.mountGalleryTabs(document.querySelector('.gallery-tabs'),'images',
        {images:'相册',files:'文件',group:'保险箱分类'}, value => {
          window.glassTest.selected = value;
          tabs.update(value);
        });
      const back = controls.mountGalleryAction(document.querySelector('#back'),{id:'back-control',label:'返回',icon:'back',onClick(){}});
      const menu = controls.mountGalleryUpload(document.querySelector('#upload'),{
        label:'添加',disabled:false,mediaLabel:'照片',fileLabel:'文档',onMedia(){},onFile(){window.glassTest.uploads++},
      });
      window.glassTest.dispose = () => { menu.dispose(); back.dispose(); tabs.dispose(); };
    }, fallback);
    const images=page.getByRole('tab',{name:'相册'}), files=page.getByRole('tab',{name:'文件'});
    await images.waitFor();
    const box=await images.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    if (!fallback && await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))) {
      assert.ok(await page.evaluate(()=>window.glassTest.paints>0),'WebGL lens did not paint its own tab labels');
    }
    await page.mouse.up();
    await files.click(); await page.waitForFunction(()=>window.glassTest.selected==='files');
    assert.equal(await files.getAttribute('aria-selected'),'true');
    await files.focus(); await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(()=>window.glassTest.selected==='images');
    for (const [key, target] of [['ArrowLeft','files'],['ArrowRight','images'],['End','files'],['Home','images']]) {
      await page.keyboard.press(key);
      await page.waitForFunction(value => window.glassTest.selected === value, target);
    }
    await page.getByRole('button',{name:'添加'}).click();
    await page.getByRole('menuitem',{name:'文档'}).click();
    assert.equal(await page.evaluate(()=>window.glassTest.uploads),1);
    await page.getByRole('button',{name:'添加'}).click();
    await page.getByRole('menuitem',{name:'文档'}).waitFor();
    await page.evaluate(()=>window.glassTest.dispose());
    assert.equal(await page.locator('[data-gallery-glass], [data-glass-popup], [data-glass-host]').count(),0);
    assert.deepEqual(await page.evaluate(()=>window.glassTest.observed),[]);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('gallery glass: bounded label texture, chooser, keyboard, fallback and synchronous unmount passed');
} finally {
  await browser?.close();
  await server.close();
}
