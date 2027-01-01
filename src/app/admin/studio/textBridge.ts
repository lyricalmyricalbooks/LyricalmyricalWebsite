// Typing on the page. Runs inside previewBridge's closure, after the canvas tools, so it shares their look (toolButton, overlay)
// and the bridge's helpers. In the new designer one click on words types in them, and one bar sits just above them: smaller,
// the size now, bigger, bold, italic, the site's own colours, a colour of their own, Done. Studio hears every change as it is
// made, so the panel follows and the draft saves by itself. The old designer types on a double-click, with the same bar.
//
// Where a look is kept depends on the words (wordHome): a section's words, the shop's own words (header, footer, bag), or words
// that are a whole part of a page, whose panel already has a size, weight and colour: the bar writes those.
import { WORD_SIZES } from "../../features/site/wordStyles";

export const TEXT_TOOLS_SOURCE = String.raw`
  var WORD_COLOR=[['text','Text colour','rgb(var(--fg-rgb))'],['soft','Softer colour','var(--muted)'],['accent','Accent colour','var(--accent)']],SIZE_STEPS=__SIZE_STEPS__,textSession=0,textBar=null,repaintBar=null,heldText=[],heldCss=new Map();
  function plainText(n){
    var out='';Array.from(n.childNodes||[]).forEach(function(child){
      if(child.nodeType===3){out+=child.nodeValue||'';return;}
      if(child.nodeType!==1)return;
      if(child.tagName==='BR'){out+='\n';return;}
      if((child.tagName==='DIV'||child.tagName==='P')&&out&&out.slice(-1)!=='\n')out+='\n';
      out+=plainText(child);
    });return out;
  }
  // Typing happens in a copy of the words: the page's own pieces wait aside, untouched, and go back just before the page
  // draws Studio's next design. So new words never flash back to the old ones, and words Studio refused do go back.
  function putBack(){heldText.splice(0).forEach(function(h){if(h.node!==editingNode)h.node.replaceChildren.apply(h.node,h.own);else heldText.push(h);});
    heldCss.forEach(function(css,sheet){sheet.textContent=css;});heldCss.clear();}
  /** Where a click landed in the words, so typing starts there and not at the beginning. */
  function caretAt(field,at){
    var range=null;try{
      if(document.caretPositionFromPoint){var p=document.caretPositionFromPoint(at.x,at.y);if(p&&field.contains(p.offsetNode)){range=document.createRange();range.setStart(p.offsetNode,p.offset);}}
      else if(document.caretRangeFromPoint){var r=document.caretRangeFromPoint(at.x,at.y);if(r&&field.contains(r.startContainer))range=r;}
    }catch(err){}
    if(!range){range=document.createRange();range.selectNodeContents(field);range.collapse(false);}else range.collapse(true);
    return range;
  }
  // The page may be shown smaller than life to fit the screen. Studio's own bar is not part of it: it stays full size.
  function lifeSize(){try{var f=window.frameElement,s=f?f.getBoundingClientRect().width/innerWidth:1;return s>0&&s<1?Math.min(2.5,1/s):1;}catch(err){return 1;}}
  function fitBar(){if(!textBar)return;var k=lifeSize();textBar.style.transformOrigin='0 0';textBar.style.transform=k<1.02?'':'scale('+k+')';textBar.style.maxWidth='calc((100vw - 16px)/'+k+')';if(innerWidth<600)textBar.style.width=textBar.style.maxWidth;}
  function hexOf(colour){var c=document.createElement('canvas').getContext('2d');if(!c)return '';c.fillStyle='#010203';c.fillStyle=colour;var a=c.fillStyle;return /^#[0-9a-f]{6}$/i.test(a)?a:'';}
  function lum(hex){return [1,3,5].map(function(i){var v=parseInt(hex.slice(i,i+2),16)/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}).reduce(function(s,v,i){return s+v*[.2126,.7152,.0722][i];},0);}
  /** The plain colour behind these words, or "" when a picture or nothing certain is there. */
  function behind(n){for(;n&&n.nodeType===1;n=n.parentElement){var s=getComputedStyle(n);if(s.backgroundImage!=='none')return '';var h=hexOf(s.backgroundColor);if(h)return h;if(!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor))return '';}return '#ffffff';}
  /** What keeps the look of these words, or null when they can only be typed. */
  function wordHome(target){var n=target.node;
    if(target.kind==='section')return n.hasAttribute('data-theme-field')?{how:'section',key:target.key}:null;
    var region=closest(n,'[data-store-region]');if(region&&norm(region.textContent)===norm(n.textContent))return {how:'region',key:region.getAttribute('data-store-region')};
    var key=n.getAttribute('data-studio-copy')||n.getAttribute('data-studio-style-text');return key?{how:'site',key:key}:null;}
  /** Size, bold, italic and colour. */
  function addWordStyle(bar,target,field){
    var home=wordHome(target);if(!home)return;
    var region=home.how==='region',phone=innerWidth<768,now=Object.assign({},target.style);
    if(region){var kept=((window.__studioPreviewDesign||{}).regions||{});now={size:kept[home.key+'Scale'],phoneSize:kept[home.key+'MobileScale'],color:kept[home.key+'Color']};}
    var set=function(patch){Object.assign(now,patch);target.style=now;send({type:'WORD_STYLE',how:home.how,key:home.key,sectionId:target.sectionId,blockId:target.blockId,patch:patch,session:textSession});paint();};
    var group=function(){var g=document.createElement('span');g.style.cssText='flex-shrink:0;display:inline-flex;align-items:center;gap:4px;';bar.appendChild(g);return g;};
    var sizes=group(),looks=group(),colours=group();[looks,colours].forEach(function(g){g.style.borderLeft='1px solid rgba(255,255,255,.22)';g.style.paddingLeft='8px';g.style.marginLeft='4px';});
    var stepAt=function(){var big=now.size==='XL'||now.size==='XXL',id=phone?now.phoneSize||(big?'L':now.size)||'M':now.size||'M';return Math.max(0,SIZE_STEPS.findIndex(function(x){return x.id===id;}));};
    var sizeTo=function(by){var one={};one[phone?'phoneSize':'size']=SIZE_STEPS[Math.max(0,Math.min(SIZE_STEPS.length-1,stepAt()+by))].id;set(one);};
    var letter=function(b,size,mark){b.innerHTML='<span aria-hidden="true" style="display:inline-flex;align-items:baseline;gap:1px;font-weight:600;font-size:'+size+'px">A<span style="font-size:14px">'+mark+'</span></span>';return b;};
    var smaller=letter(toolButton('Smaller',function(){sizeTo(-1);}),14,'\u2212'),normal=toolButton('Usual size',function(){var one={};one[phone?'phoneSize':'size']=null;set(one);}),bigger=letter(toolButton('Bigger',function(){sizeTo(1);}),19,'+');
    normal.style.minWidth='70px';[smaller,normal,bigger].forEach(function(b){sizes.appendChild(b);});
    var heavy=function(){return parseInt(getComputedStyle(field).fontWeight,10)>=600;},slanted=function(){return getComputedStyle(field).fontStyle==='italic';};
    var isBold=function(){return region||now.bold==null?heavy():now.bold;},isItalic=function(){return region||now.italic==null?slanted():now.italic;};
    var bold=toolButton('Bold',function(){set({bold:!isBold()});}),italic=toolButton('Italic',function(){set({italic:!isItalic()});});
    bold.innerHTML='<b aria-hidden="true" style="font-weight:800">B</b>';italic.innerHTML='<i aria-hidden="true" style="font-family:Georgia,serif;font-size:15px">I</i>';
    if(target.format!=='html'){looks.appendChild(bold);looks.appendChild(italic);}else looks.remove();
    var ring=function(dot,on){dot.style.boxShadow=on?'0 0 0 2px #141413,0 0 0 4px #fff':'inset 0 0 0 1px rgba(255,255,255,.4)';};
    var round=function(b,background){var dot=document.createElement('span');dot.setAttribute('data-dot','');dot.style.cssText='width:22px;height:22px;border-radius:50%;background:'+background;b.textContent='';b.appendChild(dot);b.style.padding='0';b.style.background='transparent';b.style.display='inline-flex';b.style.alignItems='center';b.style.justifyContent='center';colours.appendChild(b);return dot;};
    var back=behind(field),seen={},dots=[];WORD_COLOR.forEach(function(x){var probe=document.createElement('span');probe.style.cssText='display:none;color:'+x[2];(closest(field,SEC)||field.parentElement||field).appendChild(probe);var shade=hexOf(getComputedStyle(probe).color);probe.remove();
      // A colour that can't be read here, or is the same as the one before it, isn't offered.
      if(!shade||seen[shade]||back&&(Math.max(lum(shade),lum(back))+.05)/(Math.min(lum(shade),lum(back))+.05)<2.2)return;seen[shade]=1;
      var on=function(){return region?!!now.color&&now.color===shade:now.color===x[0];},b=toolButton(x[1],function(){set({color:on()?null:region?shade:x[0]});});dots.push([b,round(b,shade),on]);});
    var ownOn=function(){return /^#/.test(now.color||'')&&!dots.some(function(d){return d[2]();});};
    var own=toolButton('Your own colour',function(){var r=field.getBoundingClientRect(),message={type:'WORD_COLOUR',how:home.how,key:home.key,sectionId:target.sectionId,blockId:target.blockId,label:target.label||'Words',now:hexOf(getComputedStyle(field).color),x:r.left,y:r.top,right:r.right,bottom:r.bottom};if(editing)editing();send(message);}),ownDot=round(own,'');
    function paint(){
      var at=stepAt();normal.textContent=SIZE_STEPS[at].label;normal.title='Back to the usual size';
      [[smaller,at===0],[bigger,at===SIZE_STEPS.length-1]].forEach(function(x){x[0].setAttribute('aria-disabled',x[1]?'true':'false');x[0].style.opacity=x[1]?'.4':'1';});
      [[bold,isBold()],[italic,isItalic()]].forEach(function(x){x[0].setAttribute('aria-pressed',x[1]?'true':'false');x[0].style.background=x[1]?'#fff':'#2b2b29';x[0].style.color=x[1]?'#111':'#fff';});
      dots.forEach(function(d){d[0].setAttribute('aria-pressed',d[2]()?'true':'false');ring(d[1],d[2]());});
      ownDot.style.background=ownOn()?now.color:'conic-gradient(#e5484d,#f5d90a,#30a46c,#3e9bff,#8e4ec6,#e5484d)';ring(ownDot,ownOn());own.setAttribute('aria-pressed',ownOn()?'true':'false');
      requestAnimationFrame(placeTextBar);}
    repaintBar=paint;paint();return {phone:phone};
  }
  /** Just above the words; under them when there is no room; along the bottom on a phone-width page. */
  function placeTextBar(){if(!textBar||!editingNode)return;fitBar();var bar=textBar.getBoundingClientRect(),r=editingNode.getBoundingClientRect();
    if(innerWidth<600){textBar.style.left='8px';textBar.style.top=(innerHeight-bar.height-8)+'px';return;}
    var top=r.top-bar.height-12;if(top<8)top=r.bottom+12;if(top>innerHeight-bar.height-8)top=8;
    textBar.style.left=Math.max(8,Math.min(r.left-6,innerWidth-bar.width-8))+'px';textBar.style.top=top+'px';}
  window.addEventListener('scroll',function(){if(textBar)placeTextBar();},true);window.addEventListener('resize',function(){if(textBar)placeTextBar();});
  function startTextEdit(target,at){
    if(!target)return;
    if(spacingSession)spacingSession.finish(true);
    if(!target.editable){send({type:'INLINE_TEXT_UNAVAILABLE',kind:target.kind,sectionId:target.sectionId,blockId:target.blockId,key:target.key});return;}
    if(editing){if(editingNode===target.node)return;editing();}
    var field=target.node,session=textSession=Date.now()+Math.random(),held=heldText.find(function(h){return h.node===field;}),own=held?held.own:Array.from(field.childNodes),originalHtml=field.innerHTML,originalValue=target.format==='html'?field.innerHTML:target.kind==='style'?target.text:field.textContent||'',sent=originalValue,timer=null;
    if(held)heldText.splice(heldText.indexOf(held),1);
    var read=function(){return target.format==='html'?field.innerHTML:plainText(field);};
    var tell=function(){clearTimeout(timer);timer=null;var value=read();if(value===sent)return;sent=value;
      send({type:'INLINE_TEXT_COMMIT',kind:target.kind,sectionId:target.sectionId,blockId:target.blockId,key:target.key,value:value,format:target.format,session:session,label:target.label});};
    var onInput=function(){placeTextBar();if(!timer)timer=setTimeout(tell,220);};
    var toolbar=overlay('toolbar','Edit preview text');textBar=toolbar;
    toolbar.style.cssText='position:fixed;z-index:100001;display:flex;align-items:center;gap:4px;max-width:calc(100vw - 16px);padding:6px;background:#141413;color:#fff;border-radius:24px;box-shadow:0 12px 34px rgba(0,0,0,.3);font:600 12.5px Archivo,system-ui,sans-serif;';
    if(innerWidth<600){toolbar.style.overflowX='auto';toolbar.style.scrollbarWidth='none';}
    // Pressing a button never takes the caret out of the words.
    toolbar.addEventListener('mousedown',function(e){if(!closest(e.target,'input,select'))e.preventDefault();});
    function finish(cancel){
      if(!editing)return;
      if(!cancel)tell();clearTimeout(timer);
      var value=read();editing=null;editingNode=null;textBar=null;repaintBar=null;
      field.removeAttribute('contenteditable');field.style.overflowWrap=wrap;field.removeEventListener('keydown',keydown);field.removeEventListener('blur',blur);field.removeEventListener('input',onInput);
      document.removeEventListener('focusin',focusOutside,true);if(richCleanup)richCleanup();toolbar.remove();
      if(!held&&(cancel||value===originalValue))field.replaceChildren.apply(field,own);
      else{if(cancel)field.innerHTML=originalHtml;heldText.push({node:field,own:own});}
      send({type:'TEXT_EDIT_END',cancelled:!!cancel,session:session});draw();
    }
    var styled=addWordStyle(toolbar,target,field),richCleanup=target.format==='html'?addFormatting(toolbar,field):null;
    if(target.format==='html')toolbar.style.flexWrap=innerWidth<600?'nowrap':'wrap';
    var notes=[target.shared?'Everywhere this block is used':target.kind!=='section'?"Changes everywhere it's used":'',styled&&styled.phone?'Size: phones only':''].filter(Boolean).join(' · ');
    if(notes){var where=document.createElement('span');where.textContent=notes;where.style.cssText='flex-shrink:0;padding:0 8px 0 10px;white-space:nowrap;color:#d8d5cd;font-weight:500;';toolbar.appendChild(where);}
    // A phone has no room for the settings beside the page, so typing doesn't open them: this does.
    if(clickOpens&&innerWidth<600)toolbar.appendChild(toolButton('Settings',function(){var message=openMessage;finish(false);if(message){message.settings=true;send(message);}}));
    var done=toolButton('Done',function(){finish(false);});done.style.background='#fff';done.style.color='#111';if(toolbar.childElementCount)done.style.marginLeft='4px';toolbar.appendChild(done);
    // On a phone the bar is swiped sideways; Done stays in reach.
    if(innerWidth<600){done.style.position='sticky';done.style.right='0';done.style.boxShadow='-10px 0 10px #141413,8px 0 0 #141413';}
    Array.from(toolbar.querySelectorAll('button')).forEach(function(b){b.style.minHeight='40px';b.style.minWidth=b.style.minWidth||(b.querySelector('[data-dot]')?'34px':'40px');});
    place(hover,null,'');editingNode=field;editing=function(cancel){finish(cancel===true);};
    send({type:'TEXT_EDIT_START',label:target.label||'Text',session:session});draw();
    if(target.format!=='html'&&field.textContent!==originalValue)field.textContent=originalValue;else if(!held)field.innerHTML=originalHtml;
    // The browser breaks long words of anything being typed in: keep them as the page shows them.
    var wrap=field.style.overflowWrap;field.style.overflowWrap=getComputedStyle(field).overflowWrap;
    field.setAttribute('contenteditable',target.format==='html'?'true':'plaintext-only');field.focus({preventScroll:true});
    var range;if(at)range=caretAt(field,at);else{range=document.createRange();range.selectNodeContents(field);}
    var selectionRange=window.getSelection();selectionRange.removeAllRanges();selectionRange.addRange(range);
    placeTextBar();
    if(innerWidth<600){var fr=field.getBoundingClientRect(),room=innerHeight-toolbar.getBoundingClientRect().height-24;if(fr.bottom>room)window.scrollBy(0,Math.min(fr.top-16,fr.bottom-room));}
    function keydown(ev){
      ev.stopPropagation();
      if(ev.key==='Escape'){ev.preventDefault();finish(true);}
      else if(ev.key==='Enter'&&(!target.multiline||ev.ctrlKey||ev.metaKey)){ev.preventDefault();finish(false);}
    }
    function blur(ev){if(toolbar.contains(ev.relatedTarget))return;finish(false);}
    function focusOutside(ev){if(ev.target!==field&&!field.contains(ev.target)&&!toolbar.contains(ev.target))finish(false);}
    field.addEventListener('keydown',keydown);field.addEventListener('blur',blur);field.addEventListener('input',onInput);document.addEventListener('focusin',focusOutside,true);
  }
  // The look of the words is drawn at once, with the same rules the page itself uses, while the page waits for typing to end.
  window.addEventListener('message',function(e){if(e.origin!==O||e.source!==parent||!e.data||e.data.type!=='WORD_STYLE_CSS'||typeof e.data.css!=='string')return;
    Array.from(document.querySelectorAll('style[data-fm-words]')).forEach(function(sheet){if(sheet.getAttribute('data-fm-words')!==e.data.sheet)return;if(!heldCss.has(sheet))heldCss.set(sheet,sheet.textContent||'');sheet.textContent=e.data.css;});
    if(repaintBar)repaintBar();});
`.replace("__SIZE_STEPS__", JSON.stringify(WORD_SIZES.map(({ id, label }) => ({ id, label }))));
