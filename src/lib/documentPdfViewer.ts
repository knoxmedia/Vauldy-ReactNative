export const OFFICE_DOCUMENT_FORMATS = new Set(["doc", "docx", "xls", "xlsx", "ppt", "pptx"]);
export const TEXT_DOCUMENT_FORMATS = new Set(["txt", "md", "mdx", "csv", "html", "htm"]);

export function normalizeDocumentFormat(format?: string, filePath?: string): string {
  const fmt = (format || "").toLowerCase().replace(/^\./, "");
  if (fmt) return fmt;
  const match = (filePath || "").match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : "";
}

export function isOfficeDocumentFormat(format: string): boolean {
  return OFFICE_DOCUMENT_FORMATS.has(format);
}

function escapeForHtmlJs(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/</g, "\\x3c");
}

function pdfViewerShell(pdfJsInline: string, bodyScript: string): string {
  const safeJs = pdfJsInline.replace(/<\/script/gi, "<\\/script");
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #101925;
      touch-action: manipulation;
    }
    #wrap {
      width: 100%;
      height: 100%;
      overflow: auto;
      -webkit-overflow-scrolling: touch;
    }
    #spacer { position: relative; margin: 0 auto; }
    #stage {
      position: absolute;
      top: 0;
      left: 0;
      transform-origin: top left;
    }
    canvas { display: block; }
    #status {
      color: #bbb;
      font: 18px/1.5 sans-serif;
      padding: 24px;
      text-align: center;
    }
  </style>
  <script>${safeJs}</script>
</head>
<body>
  <div id="wrap"><div id="status"></div></div>
  <script>${bodyScript}</script>
</body>
</html>`;
}

function pdfViewerRuntime(loadSourceJs: string, initialPage: number, workerSrc: string): string {
  const page = Math.max(1, Math.floor(initialPage));
  const worker = escapeForHtmlJs(workerSrc);
  return `(function () {
      var currentPage = ${page};
      var pdfDoc = null;
      var rendering = false;
      var pendingPage = 0;
      var viewScale = 1;
      var minViewScale = 1;
      var maxViewScale = 4;
      var pinchStartDist = 0;
      var pinchStartScale = 1;
      var isPinching = false;
      var touchStartX = 0;
      var touchStartY = 0;
      var lastTapAt = 0;

      function post(msg) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        }
      }

      function resetViewScale() {
        viewScale = 1;
        var wrap = document.getElementById('wrap');
        if (wrap) {
          wrap.scrollLeft = 0;
          wrap.scrollTop = 0;
        }
      }

      function updateStageLayout(canvas) {
        var spacer = document.getElementById('spacer');
        var stage = document.getElementById('stage');
        if (!spacer || !stage || !canvas) return;
        var width = parseFloat(canvas.style.width);
        var height = parseFloat(canvas.style.height);
        spacer.style.width = Math.ceil(width * viewScale) + 'px';
        spacer.style.height = Math.ceil(height * viewScale) + 'px';
        stage.style.width = width + 'px';
        stage.style.height = height + 'px';
        stage.style.transform = 'scale(' + viewScale + ')';
      }

      function renderPage(num) {
        if (!pdfDoc) return;
        if (rendering) {
          pendingPage = num;
          return;
        }
        rendering = true;
        resetViewScale();
        pdfDoc.getPage(num).then(function (page) {
          var wrap = document.getElementById('wrap');
          var wrapWidth = (wrap && wrap.clientWidth) || window.innerWidth || 360;
          var baseViewport = page.getViewport({ scale: 1 });
          var fitScale = baseViewport.width > 0 ? wrapWidth / baseViewport.width : 1.35;
          var renderScale = fitScale * Math.min(3, window.devicePixelRatio || 2);
          var viewport = page.getViewport({ scale: renderScale });
          var canvas = document.createElement('canvas');
          canvas.style.width=wrapWidth+'px';
          canvas.style.height=(wrapWidth*viewport.height/viewport.width)+'px';
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          var spacer = document.createElement('div');
          spacer.id = 'spacer';
          var stage = document.createElement('div');
          stage.id = 'stage';
          stage.appendChild(canvas);
          spacer.appendChild(stage);
          wrap.innerHTML = '';
          wrap.appendChild(spacer);
          updateStageLayout(canvas);
          return page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
        }).then(function () {
          currentPage = num;
          if(pendingPage===currentPage)pendingPage=0;
          rendering = false;
          post({ type: 'page', page: currentPage, pages: pdfDoc.numPages });
          if (pendingPage && pendingPage !== currentPage) {
            var next = pendingPage;
            pendingPage = 0;
            renderPage(next);
          }
        }).catch(function (err) {
          rendering = false;
          post({ type: 'error' });
        });
      }

      window.goToPage = function (num) {
        if (!pdfDoc) return;
        var page = Math.max(1, Math.min(pdfDoc.numPages, Number(num) || 1));
        renderPage(page);
      };

      function touchDistance(touches) {
        var dx = touches[0].clientX - touches[1].clientX;
        var dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
      }

      function bindGestures() {
        var minSwipe = 48;
        document.addEventListener('touchstart', function (e) {
          if (!e.touches || !e.touches.length) return;
          if (e.touches.length === 2) {
            isPinching = true;
            pinchStartDist = touchDistance(e.touches);
            pinchStartScale = viewScale;
            e.preventDefault();
            return;
          }
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        }, { passive: false });
        document.addEventListener('touchmove', function (e) {
          if (!isPinching || !e.touches || e.touches.length < 2) return;
          var dist = touchDistance(e.touches);
          if (!pinchStartDist) return;
          viewScale = Math.max(minViewScale, Math.min(maxViewScale, pinchStartScale * (dist / pinchStartDist)));
          var canvas = document.querySelector('#stage canvas');
          if (canvas) updateStageLayout(canvas);
          e.preventDefault();
        }, { passive: false });
        document.addEventListener('touchend', function (e) {
          if (e.touches && e.touches.length >= 2) return;
          if(isPinching){isPinching=false;pinchStartDist=0;touchStartX=NaN;return;}
          if(!isFinite(touchStartX))return;
          if (!pdfDoc) return;
          var t = e.changedTouches && e.changedTouches[0];
          if (!t) return;
          var now = Date.now();
          var dx = t.clientX - touchStartX;
          var dy = t.clientY - touchStartY;
          if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && now - lastTapAt < 300) {
            resetViewScale();
            var canvas = document.querySelector('#stage canvas');
            if (canvas) updateStageLayout(canvas);
            lastTapAt = 0;
            return;
          }
          lastTapAt = now;
          if (viewScale > 1.02) return;
          if (Math.abs(dx) < minSwipe || Math.abs(dx) < Math.abs(dy) * 1.2) return;
          if (dx < 0 && currentPage < pdfDoc.numPages) window.goToPage(currentPage + 1);
          else if (dx > 0 && currentPage > 1) window.goToPage(currentPage - 1);
        }, { passive: true });
      }
      bindGestures();

      function resolvePdfJs() {
        return globalThis.pdfjsLib || globalThis["pdfjs-dist/build/pdf"] || window.pdfjsLib;
      }

      var bootAttempts = 0;
      function opened(doc) {
        pdfDoc = doc;
        renderPage(Math.max(1, Math.min(doc.numPages, currentPage)));
        doc.getOutline().then(function(outline) {
          if(!outline || !outline.length) return;
          window.jumpChapter = function(i){
            var dest=outline[i] && outline[i].dest;
            Promise.resolve(typeof dest==='string'?doc.getDestination(dest):dest).then(function(ref){
              if(!ref)return;
              return typeof ref[0]==='number'?ref[0]:doc.getPageIndex(ref[0]);
            }).then(function(index){if(typeof index==='number')window.goToPage(index+1);}).catch(function(){});
          };
          post({type:'toc', titles:outline.map(function(chapter){return chapter.title;})});
        }).catch(function(){});
      }
      window.zoomPage=function(){
        viewScale=viewScale>1?1:2;
        var canvas=document.querySelector('#stage canvas');
        if(canvas)updateStageLayout(canvas);
      };
      window.addEventListener('resize',function(){ if(pdfDoc)renderPage(currentPage); });
      function boot() {
        var pdfjsLib = resolvePdfJs();
        if (!pdfjsLib) {
          bootAttempts += 1;
          if (bootAttempts > 200) {
          post({ type: 'error' });
            return;
          }
          setTimeout(boot, 50);
          return;
        }
        try {
          pdfjsLib.GlobalWorkerOptions.workerSrc = '${worker}';
          ${loadSourceJs}
        } catch (err) {
          post({ type: 'error' });
        }
      }
      boot();
    })();`;
}

/** HTML viewer that renders a PDF with bundled pdf.js inlined in the page. */
export function buildPdfViewerHtmlFromUrl(
  pdfUrl: string,
  pdfJsInline: string,
  pdfWorkerSrc: string,
  initialPage = 1,
): string {
  const url = escapeForHtmlJs(pdfUrl);
  const loadSource = `pdfjsLib.getDocument({ url: '${url}', disableWorker: true, isEvalSupported: false }).promise.then(opened).catch(function (err) {
          post({ type: 'error', status: err && err.status });
        });`;
  return pdfViewerShell(pdfJsInline, pdfViewerRuntime(loadSource, initialPage, pdfWorkerSrc));
}

/** Fallback viewer — renders from base64 PDF bytes with bundled pdf.js inlined. */
export function buildPdfViewerHtml(
  base64: string,
  pdfJsInline: string,
  pdfWorkerSrc: string,
  initialPage = 1,
): string {
  const data = escapeForHtmlJs(base64);
  const loadSource = `function base64ToUint8Array(base64) {
          var raw = atob(base64);
          var len = raw.length;
          var bytes = new Uint8Array(len);
          for (var i = 0; i < len; i++) bytes[i] = raw.charCodeAt(i);
          return bytes;
        }
        pdfjsLib.getDocument({ data: base64ToUint8Array('${data}'), disableWorker: true, isEvalSupported: false }).promise.then(opened).catch(function (err) {
          post({ type: 'error', status: err && err.status });
        });`;
  return pdfViewerShell(pdfJsInline, pdfViewerRuntime(loadSource, initialPage, pdfWorkerSrc));
}

export function buildTextViewerHtml(text: string, format: string, initial = 0): string {
  const html = format === "html" || format === "htm";
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // Content is isolated from the native bridge. Keep HTML layout without running document scripts.
  const page = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <style>body{margin:0;padding:18px;background:#101925;color:#edf4fb;font:17px/1.85 sans-serif;overflow-wrap:anywhere}
  pre{white-space:pre-wrap;font:inherit}img{max-width:100%}</style>${html ? text : "<pre>" + escaped + "</pre>"}`;
  const value = JSON.stringify(page).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>body{margin:0;background:#101925}iframe{border:0;width:100%;height:100%;position:absolute}</style></head>
  <body><iframe id="text" sandbox="allow-same-origin"></iframe>
  <script>
    var frame=document.getElementById('text');
    frame.onload=function(){
      var win=frame.contentWindow, doc=frame.contentDocument;
      var scroll=doc.scrollingElement || doc.body;
      function range(){return Math.max(0,scroll.scrollHeight-win.innerHeight)}
      function report(){
        var percent=range()?Math.min(1,Math.max(0,scroll.scrollTop/range())):1;
        window.ReactNativeWebView.postMessage(JSON.stringify({type:'text',percent:percent}));
      }
      doc.addEventListener('click',function(e){if(e.target.closest('a'))e.preventDefault()});
      win.scrollTo(0,range()*${Number.isFinite(initial) ? Math.max(0, Math.min(1, initial)) : 0});
      report();
      var timer;
      win.addEventListener('scroll',function(){clearTimeout(timer);timer=setTimeout(report,120)});
    };
    frame.srcdoc=${value};
  </script></body></html>`;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function parseResumePage(position: unknown): number {
  if (typeof position === "number" && position > 0) return Math.floor(position);
  if (typeof position === "string") {
    if (position.startsWith("page:")) {
      const n = parseInt(position.slice(5), 10);
      return Number.isFinite(n) && n > 0 ? n : 1;
    }
    const n = parseInt(position, 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }
  return 1;
}
