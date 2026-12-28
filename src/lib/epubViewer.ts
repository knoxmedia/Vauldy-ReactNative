import { EPUB_INLINE } from "./epubInline";

export function buildEpubViewerHtml(url: string, location?: string) {
  const scripts = EPUB_INLINE.replace(/<\/script/gi, "<\\/script");
  const source = JSON.stringify(url).replace(/</g, "\\u003c");
  const cfi = JSON.stringify(location?.startsWith("epubcfi(") ? location : null).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>html,body,#book{margin:0;height:100%;width:100%;overflow:hidden;background:#101925}</style>
    <script>${scripts}</script></head>
    <body><div id="book"></div><script>
    (function(){
      function send(value){window.ReactNativeWebView.postMessage(JSON.stringify(value));}
      function fail(){send({type:"error"});}
      var book=ePub();
      book.open(${source},"epub").then(function(){
        var view=book.renderTo("book",{width:"100%",height:"100%",spread:"none",allowScriptedContent:false});
        view.themes.default({body:{color:"#edf4fb !important",background:"#101925 !important","line-height":"1.65 !important"},a:{color:"#66cafa !important"}});
        view.on("relocated",function(loc){
          var start=loc.start, display=start.displayed;
          var portion=(display.page-1)/Math.max(1,display.total);
          send({type:"epub",position:start.cfi,percent:loc.atEnd?1:(start.index+portion)/Math.max(1,book.spine.length),atStart:loc.atStart,atEnd:loc.atEnd});
        });
        view.on("displayError",fail);
        window.turnPage=function(delta){if(delta>0)view.next();else view.prev();};
        book.loaded.navigation.then(function(nav){
          var chapters=[];
          function collect(nodes){nodes.forEach(function(node){chapters.push(node);if(node.subitems) collect(node.subitems);});}
          collect(nav.toc);
          window.jumpChapter=function(i){if(chapters[i])view.display(chapters[i].href);};
          send({type:"toc",titles:chapters.map(function(c){return c.label.trim();})});
        });
        var saved=${cfi};
        return view.display(saved || undefined);
      }).catch(fail);
    })();
    </script></body></html>`;
}
