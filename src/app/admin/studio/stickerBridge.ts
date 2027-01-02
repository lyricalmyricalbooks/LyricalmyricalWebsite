// Stickers on a part, inside the preview (components/stickers.tsx). Runs in previewBridge's closure. In Edit mode a sticker can be
// dragged with a mouse or a finger; letting go reports its new place once (STICKER_PLACE), as one undoable change. A press without a
// drag opens its settings. The page itself is only moved for the eye while dragging: it redraws from Studio's next snapshot.
import { CLEAR } from "../../components/stickers";

export const STICKER_SOURCE = String.raw`
  var stickerDrag=null,stickerSkip=false;
  function stickerAt(n){return mode==='edit'?closest(n,'[data-sticker-id]'):null;}
  document.addEventListener('pointerdown',function(e){
    var el=stickerAt(e.target),sec=el&&closest(el,SEC);if(!stickerDrag)stickerSkip=false;if(!sec||e.button!==0||stickerDrag)return;
    if(editing)editing();e.stopPropagation();
    var cs=getComputedStyle(el),phone=cs.getPropertyValue('--phone').trim()==='1',x0=parseFloat(cs.getPropertyValue('--x'))||0,y0=parseFloat(cs.getPropertyValue('--y'))||0;
    var k=sec.getBoundingClientRect().width/(sec.offsetWidth||1)||1,wide=Math.max(1,sec.clientWidth-20-el.offsetWidth),tall=Math.max(1,sec.clientHeight-(el.hasAttribute('data-inside')?el.offsetHeight+2*(${CLEAR.em}*parseFloat(cs.fontSize)+${CLEAR.px}):0));
    var at={x:x0,y:y0},far=false,sx=e.clientX,sy=e.clientY,top=scrollY;
    try{el.setPointerCapture(e.pointerId);}catch(err){}
    function put(x,y){el.style.setProperty('--x',x);el.style.setProperty('--y',y);}
    function move(ev){if(ev.pointerId!==e.pointerId)return;var dx=(ev.clientX-sx)/k,dy=(ev.clientY-sy+scrollY-top)/k;if(!far&&Math.abs(dx)+Math.abs(dy)<5)return;
      if(!far){far=true;send({type:'TEXT_EDIT_START',label:'Moving a sticker'});place(hover,null);}
      at={x:Math.max(0,Math.min(100,x0+dx/wide*100)),y:Math.max(0,Math.min(100,y0+dy/tall*100))};put(at.x,at.y);}
    function done(cancel){if(!stickerDrag)return;stickerDrag=null;el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',stop);document.removeEventListener('keydown',key,true);
      if(!far)return;stickerSkip=true;
      // The dragged place stays until Studio has drawn it, or goes at once when the drag was called off.
      if(cancel){el.style.removeProperty('--x');el.style.removeProperty('--y');}else setTimeout(function(){el.style.removeProperty('--x');el.style.removeProperty('--y');},400);
      if(!cancel)send({type:'STICKER_PLACE',sectionId:sid(sec),stickerId:el.getAttribute('data-sticker-id'),x:at.x,y:at.y,phone:phone});
      send({type:'TEXT_EDIT_END',cancelled:!!cancel});}
    function up(ev){if(ev.pointerId===e.pointerId)done(false);}function stop(){done(true);}
    function key(ev){if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();done(true);}}
    stickerDrag=done;el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',stop);document.addEventListener('keydown',key,true);
  },true);
  document.addEventListener('dragstart',function(e){if(stickerDrag||stickerAt(e.target)){e.preventDefault();e.stopImmediatePropagation();}},true);
  /** Brings a sticker into view once it is drawn: the one just added, or opened in the panel. */
  function stickerShow(id,tries){var all=document.querySelectorAll('[data-sticker-id]'),el=null,i;for(i=0;i<all.length;i++)if(all[i].getAttribute('data-sticker-id')===id)el=all[i];
    if(!el){if(tries>0)setTimeout(function(){stickerShow(id,tries-1);},150);return;}
    var r=el.getBoundingClientRect();if(r.height&&(r.top<60||r.bottom>innerHeight-60))el.scrollIntoView({behavior:'smooth',block:'center'});}
  /** A press on a sticker: true when it was one, so nothing under it answers as well. */
  function stickerClick(e){var el=stickerAt(e.target),sec=el&&closest(el,SEC);if(!sec)return false;e.preventDefault();e.stopPropagation();if(stickerSkip){stickerSkip=false;return true;}
    clearTimeout(openTimer);selected=sid(sec);selectedKey=null;pickedEl=null;block=null;draw();send({type:'SECTION_SELECT',instanceId:selected,blockId:null,click:true,settings:true,sticker:el.getAttribute('data-sticker-id')});return true;}
`;
