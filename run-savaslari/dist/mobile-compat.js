/* Small compatibility layer for embedded phone browsers. */
(function(w){
 'use strict';
 if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{configurable:true,writable:true,value:function(index){var i=Number(index)||0;i=i<0?Math.ceil(i):Math.floor(i);return this[i<0?this.length+i:i];}});
 if(!Array.prototype.flat)Object.defineProperty(Array.prototype,'flat',{configurable:true,writable:true,value:function(depth){var out=[],limit=depth===undefined?1:Number(depth);function visit(a,d){for(var i=0;i<a.length;i++)if(i in a){if(d>0&&Array.isArray(a[i]))visit(a[i],d-1);else out.push(a[i]);}}visit(this,limit);return out;}});
 if(!Array.prototype.flatMap)Object.defineProperty(Array.prototype,'flatMap',{configurable:true,writable:true,value:function(fn,scope){return this.map(fn,scope).flat();}});
 if(!Object.fromEntries)Object.fromEntries=function(entries){var out={};Array.from(entries).forEach(function(pair){Object.defineProperty(out,pair[0],{value:pair[1],writable:true,enumerable:true,configurable:true});});return out;};
 if(!w.ResizeObserver)w.ResizeObserver=function(callback){this.observe=function(){w.addEventListener('resize',callback);};this.disconnect=function(){w.removeEventListener('resize',callback);};};
 if(w.CanvasRenderingContext2D&&!w.CanvasRenderingContext2D.prototype.roundRect){
  w.CanvasRenderingContext2D.prototype.roundRect=function(x,y,width,height,radius){
   var r=Array.isArray(radius)?radius[0]:radius;r=typeof r==='number'?r:0;
   if(width<0){x+=width;width=-width;}if(height<0){y+=height;height=-height;}
   r=Math.max(0,Math.min(r,width/2,height/2));
   this.moveTo(x+r,y);this.lineTo(x+width-r,y);this.quadraticCurveTo(x+width,y,x+width,y+r);
   this.lineTo(x+width,y+height-r);this.quadraticCurveTo(x+width,y+height,x+width-r,y+height);
   this.lineTo(x+r,y+height);this.quadraticCurveTo(x,y+height,x,y+height-r);
   this.lineTo(x,y+r);this.quadraticCurveTo(x,y,x+r,y);this.closePath();
  };
 }
 // A PointerEvent preventDefault alone does not suppress every native iOS touch gesture.
 // Keep this non-passive TouchEvent guard even on browsers with native pointer support.
 function protectDrawingGesture(event){
  var target=event.target;
  if(!target||target.id!=='drawCanvas')return;
  if(event.cancelable!==false)event.preventDefault();
 }
 for(var gesture of ['touchstart','touchmove','gesturestart','gesturechange','contextmenu'])document.addEventListener(gesture,protectDrawingGesture,{passive:false,capture:true});
 if(!w.PointerEvent){
  function send(type,touch,target){var event=document.createEvent('Event');event.initEvent(type,true,true);event.clientX=touch.clientX;event.clientY=touch.clientY;event.pointerId=touch.identifier+1;event.pointerType='touch';event.button=0;event.isPrimary=true;target.dispatchEvent(event);}
  function canvasTouch(event,type){var target=event.target;if(!target||!target.getContext||!event.changedTouches.length)return;event.preventDefault();send(type,event.changedTouches[0],target);}
  document.addEventListener('touchstart',function(e){canvasTouch(e,'pointerdown');},{passive:false});
  document.addEventListener('touchmove',function(e){canvasTouch(e,'pointermove');},{passive:false});
  document.addEventListener('touchend',function(e){canvasTouch(e,'pointerup');},{passive:false});
  document.addEventListener('touchcancel',function(e){canvasTouch(e,'pointercancel');},{passive:false});
 }
})(window);
