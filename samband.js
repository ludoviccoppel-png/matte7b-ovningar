/* samband.js – koordinatsystem i SVG för apparna under Samband */
(function(){
"use strict";
var NS="http://www.w3.org/2000/svg";
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}
function fmt(v){var r=Math.round(v*100)/100;var s=String(r).replace(".",",");return s.replace("-","−");}
function nice(range){var raw=range/10,p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;}
function Plot(svg,o){
  this.svg=svg;this.o=o||{};this.W=o.W||640;this.H=o.H||460;
  svg.setAttribute("viewBox","0 0 "+this.W+" "+this.H);svg.classList.add("plot");
  this.set(o);
}
Plot.prototype.set=function(o){
  for(var k in o)this.o[k]=o[k];o=this.o;
  this.L=48;this.R=26;this.T=22;this.B=38;
  this.pw=this.W-this.L-this.R;this.ph=this.H-this.T-this.B;
  this.xs=o.xstep||nice(o.xmax-o.xmin);this.ys=o.ystep||nice(o.ymax-o.ymin);
  this.xl=o.xlab||this.xs;this.yl=o.ylab||this.ys;
};
Plot.prototype.X=function(x){var o=this.o;return this.L+(x-o.xmin)/(o.xmax-o.xmin)*this.pw;};
Plot.prototype.Y=function(y){var o=this.o;return this.T+(o.ymax-y)/(o.ymax-o.ymin)*this.ph;};
Plot.prototype.clear=function(){
  var s=this.svg,o=this.o,self=this;while(s.firstChild)s.removeChild(s.firstChild);
  var g=el("g",{},s);
  function fl(v,st){return Math.ceil((v-1e-9)/st)*st;}
  for(var x=fl(o.xmin,this.xs);x<=o.xmax+1e-9;x+=this.xs)el("line",{x1:this.X(x),x2:this.X(x),y1:this.T,y2:this.T+this.ph,stroke:"#e3e8f1"},g);
  for(var y=fl(o.ymin,this.ys);y<=o.ymax+1e-9;y+=this.ys)el("line",{y1:this.Y(y),y2:this.Y(y),x1:this.L,x2:this.L+this.pw,stroke:"#e3e8f1"},g);
  var x0=this.X(Math.min(Math.max(0,o.xmin),o.xmax)),y0=this.Y(Math.min(Math.max(0,o.ymin),o.ymax));
  el("line",{x1:this.L-4,x2:this.L+this.pw+12,y1:y0,y2:y0,stroke:"#18223d","stroke-width":2},g);
  el("path",{d:"M"+(this.L+this.pw+6)+","+(y0-5)+" L"+(this.L+this.pw+14)+","+y0+" L"+(this.L+this.pw+6)+","+(y0+5),fill:"#18223d"},g);
  el("line",{x1:x0,x2:x0,y1:this.T+this.ph+4,y2:this.T-12,stroke:"#18223d","stroke-width":2},g);
  el("path",{d:"M"+(x0-5)+","+(this.T-6)+" L"+x0+","+(this.T-14)+" L"+(x0+5)+","+(this.T-6),fill:"#18223d"},g);
  var t=function(x,y,s,a,extra){var e=el("text",Object.assign({x:x,y:y,"font-size":13,"text-anchor":a||"middle","font-family":"Atkinson Hyperlegible,system-ui,sans-serif",fill:"#56627f"},extra||{}),g);e.textContent=s;return e;};
  for(x=fl(o.xmin,this.xl);x<=o.xmax+1e-9;x+=this.xl)if(Math.abs(x)>1e-9)t(this.X(x),y0+16,fmt(x));
  for(y=fl(o.ymin,this.yl);y<=o.ymax+1e-9;y+=this.yl)if(Math.abs(y)>1e-9)t(x0-6,this.Y(y)+4,fmt(y),"end");
  t(x0-6,y0+16,"0","end");
  t(this.L+this.pw+10,y0-8,o.xname||"x","end",{"font-weight":700,fill:"#18223d","font-size":15});
  t(x0+8,this.T-2,o.yname||"y","start",{"font-weight":700,fill:"#18223d","font-size":15});
  this.g=el("g",{},s);
};
Plot.prototype.clip=function(k,m,x0,x1){
  var o=this.o;x0=Math.max(x0==null?o.xmin:x0,o.xmin);x1=Math.min(x1==null?o.xmax:x1,o.xmax);
  if(k!==0){var a=(o.ymin-m)/k,b=(o.ymax-m)/k,lo=Math.min(a,b),hi=Math.max(a,b);x0=Math.max(x0,lo);x1=Math.min(x1,hi);}
  else if(m<o.ymin||m>o.ymax)return null;
  return x1>x0?[x0,x1]:null;
};
Plot.prototype.line=function(k,m,opt){
  opt=opt||{};var c=this.clip(k,m,opt.from,opt.to);if(!c)return;
  el("line",{x1:this.X(c[0]),y1:this.Y(k*c[0]+m),x2:this.X(c[1]),y2:this.Y(k*c[1]+m),stroke:opt.color||"#6a3fc8","stroke-width":opt.w||3.5,"stroke-dasharray":opt.dash?"9 7":"","stroke-linecap":"round",opacity:opt.op||1},this.g);
};
Plot.prototype.seg=function(x1,y1,x2,y2,opt){opt=opt||{};el("line",{x1:this.X(x1),y1:this.Y(y1),x2:this.X(x2),y2:this.Y(y2),stroke:opt.color||"#18223d","stroke-width":opt.w||2.5,"stroke-dasharray":opt.dash?"6 5":""},this.g);};
Plot.prototype.dot=function(x,y,opt){opt=opt||{};var o=this.o;if(x<o.xmin-1e-9||x>o.xmax+1e-9||y<o.ymin-1e-9||y>o.ymax+1e-9)return null;return el("circle",{cx:this.X(x),cy:this.Y(y),r:opt.r||5.5,fill:opt.color||"#6a3fc8",stroke:"#fff","stroke-width":opt.sw||2},this.g);};
Plot.prototype.text=function(x,y,s,opt){opt=opt||{};var e=el("text",{x:this.X(x)+(opt.dx||0),y:this.Y(y)+(opt.dy||0),"font-size":opt.size||15,"font-weight":700,"text-anchor":opt.a||"start",fill:opt.color||"#18223d","font-family":"Bricolage Grotesque,system-ui,sans-serif",stroke:"#fff","stroke-width":4,"paint-order":"stroke"},this.g);e.textContent=s;return e;};
Plot.prototype.tri=function(x,y,dx,dy,color,lx,ly){
  this.seg(x,y,x+dx,y,{color:color,w:3});this.seg(x+dx,y,x+dx,y+dy,{color:color,w:3});
  if(lx)this.text(x+dx/2,y,lx,{a:"middle",dy:dy>=0?18:-8,color:color,size:14});
  if(ly){var nr=this.X(x+dx)>this.W-70;this.text(x+dx,y+dy/2,ly,{dx:nr?-7:7,dy:5,a:nr?"end":"start",color:color,size:14});}
};
Plot.prototype.data=function(ev){
  var r=this.svg.getBoundingClientRect(),sx=(ev.clientX-r.left)/r.width*this.W,sy=(ev.clientY-r.top)/r.height*this.H,o=this.o;
  return {x:o.xmin+(sx-this.L)/this.pw*(o.xmax-o.xmin),y:o.ymax-(sy-this.T)/this.ph*(o.ymax-o.ymin)};
};
function slider(box,opt){
  var w=document.createElement("label");w.className="sl "+(opt.cls||"");
  w.innerHTML='<span class="nm">'+opt.name+'</span><input type="range" min="'+opt.min+'" max="'+opt.max+'" step="'+(opt.step||1)+'" value="'+opt.value+'"><span class="val"></span>';
  box.appendChild(w);var inp=w.querySelector("input"),v=w.querySelector(".val");
  function upd(){v.textContent=fmt(+inp.value);}
  inp.addEventListener("input",function(){upd();opt.on&&opt.on(+inp.value);});upd();
  return {get:function(){return +inp.value;},set:function(x){inp.value=x;upd();},el:w,input:inp};
}
function term(k,m,xs){ // "3x + 2", "−2x", "0,5x − 1", "4"
  xs=xs||"x";var s="";
  if(k!==0)s=(k===1?"":k===-1?"−":fmt(k))+xs;
  if(m!==0)s+=(s?(m>0?" + ":" − "):(m<0?"−":""))+fmt(Math.abs(m));
  return s||"0";
}
function num(s){s=String(s).trim().replace(",",".").replace("−","-").replace(/\s/g,"");if(s==="")return NaN;if(/^-?\d+\/\d+$/.test(s)){var p=s.split("/");return +p[0]/+p[1];}return s.match(/^-?\d*\.?\d+$/)?+s:NaN;}
function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){var t=b;b=a%b;a=t;}return a||1;}
window.SB={Plot:Plot,slider:slider,fmt:fmt,term:term,num:num,gcd:gcd,el:el};
})();
