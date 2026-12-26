/* pub.js – visa eller dölj innehåll för eleverna.
   Eleverna: opublicerade länkar döljs.
   Läraren: öppna valfri sida med ?editera (stäng av med ?editera=av). Opublicerat visas grått,
   och med "Logga in med Google" kan läraren publicera eller dölja varje länk. */
(function(){
"use strict";
var DB=window.FBDB||"https://matte7b-c3b39-default-rtdb.europe-west1.firebasedatabase.app";
var CFG={apiKey:"AIzaSyCzUgHRxgBVAExCNdcr5yVMq4jyVD5GRH0",authDomain:"matte7b-c3b39.firebaseapp.com",projectId:"matte7b-c3b39",appId:"1:408499568130:web:bb203e8cffea03b60ab11b"};
/* Nytt innehåll som ska vara dolt tills läraren publicerar det (gäller bara om inget val är gjort ännu) */
var DEFAULT_HIDDEN=[];
var LS="m7-pub-";
function ls(k,v){try{if(v===undefined)return localStorage.getItem(LS+k);if(v===null)localStorage.removeItem(LS+k);else localStorage.setItem(LS+k,v);}catch(e){return null;}}
var q=new URLSearchParams(location.search);
if(q.has("editera")){ls("edit",q.get("editera")==="av"?null:"1");}
var WANT=ls("edit")==="1";
function okTok(){try{var o=JSON.parse(ls("tok")||"null");return !!(o&&o.ok&&o.exp>Date.now());}catch(e){return false;}}
/* Lärarläget visas bara för inloggad lärare (konto som får skriva i databasen) */
var EDIT=WANT&&okTok();
var STATE={},loaded=false;

function keyOf(a){
  var h=a.getAttribute("href")||"";
  if(!h||/^(https?:|mailto:|#|javascript:)/i.test(h))return null;
  h=h.split("#")[0].split("?")[0].replace(/^\.\//,"");
  if(!h||h==="index.html")return null;
  return h;
}
function enc(k){return k.replace(/\./g,",").replace(/\//g,"~").replace(/[#$\[\]]/g,"_");}
function isPub(k){var e=enc(k);if(Object.prototype.hasOwnProperty.call(STATE,e))return STATE[e]!==false;return DEFAULT_HIDDEN.indexOf(k)<0;}
function items(){
  var sel=[".site-nav .dd a",".site-nav a.top",".cards a","a.pdf",".apps a"];
  var out=[];document.querySelectorAll(sel.join(",")).forEach(function(a){var k=keyOf(a);if(k)out.push([a,k]);});return out;
}
var css=document.createElement("style");
css.textContent=".pub-hide{display:none!important}"+
 ".pub-off{opacity:.45;filter:grayscale(1);outline:2px dashed #9aa0ad;outline-offset:2px}"+
 ".pub-btn{display:inline-block!important;align-self:flex-start!important;width:auto!important;min-width:0!important;height:auto!important;max-width:none!important;margin:4px 0 0 6px!important;font:700 10px/1 system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;border-radius:999px!important;padding:3px 7px!important;border:1.5px solid #17824a!important;color:#17824a!important;background:#fff!important;cursor:pointer;vertical-align:middle;filter:none;opacity:1;box-shadow:none!important;position:static!important}"+
 ".pub-off .pub-btn{border-color:#6b7280!important;color:#6b7280!important}"+
 "#pub-bar{position:fixed;left:12px;bottom:12px;z-index:9999;background:#18223d;color:#fff;font:600 13px/1.3 system-ui,sans-serif;border-radius:14px;padding:10px 12px;box-shadow:0 6px 24px #0004;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:94vw}"+
 "#pub-bar button{font:700 12px system-ui,sans-serif;border:0;border-radius:9px;padding:6px 10px;cursor:pointer}"+
 "#pub-bar .g{background:#fff;color:#18223d}#pub-bar .x{background:#334155;color:#fff}";
document.head.appendChild(css);
/* elever: dölj standarddolda direkt för att slippa blink */
if(!EDIT){ apply(); }

var busy=false,mo=null;
function apply(){
  if(busy)return; busy=true; if(mo)mo.disconnect();
  try{
  items().forEach(function(p){
    var a=p[0],k=p[1],on=isPub(k);
    if(EDIT){
      a.classList.remove("pub-hide"); a.classList.toggle("pub-off",!on);
      var b=a.querySelector(".pub-btn");
      if(!b){b=document.createElement("span");b.className="pub-btn";b.setAttribute("role","button");a.appendChild(b);
        b.addEventListener("click",function(ev){ev.preventDefault();ev.stopPropagation();toggle(k);},true);}
      var tx=on?"Publicerad":"Dold"; if(b.textContent!==tx)b.textContent=tx;
      b.title=on?"Klicka för att dölja för eleverna":"Klicka för att publicera för eleverna";
    } else {
      a.classList.remove("pub-off"); var ob=a.querySelector(".pub-btn"); if(ob)ob.remove();
      a.classList.toggle("pub-hide",!on);
    }
  });
  if(!EDIT){ document.querySelectorAll(".site-nav .grp").forEach(function(g){var t=g.querySelector("a.top");g.classList.toggle("pub-hide",!!(t&&t.classList.contains("pub-hide")));});
    /* dölj tomma grupper */
    document.querySelectorAll(".site-nav .grp").forEach(function(g){var dd=g.querySelector(".dd");if(!dd)return;var vis=[].some.call(dd.querySelectorAll("a"),function(a){return !a.classList.contains("pub-hide");});var tog=g.querySelector(".tog");if(tog)tog.style.display=vis?"":"none";});
  }
  } finally { busy=false; if(mo)mo.observe(document.body,{childList:true,subtree:true}); }
}
function load(){
  return fetch(DB+"/pub/items.json",{cache:"no-store"}).then(function(r){return r.ok?r.json():{};}).then(function(d){STATE=d||{};loaded=true;apply();}).catch(function(){loaded=true;apply();});
}
/* ---- lärarläge ---- */
var token=null;
function bar(msg){
  var b=document.getElementById("pub-bar");
  if(!b){b=document.createElement("div");b.id="pub-bar";document.body.appendChild(b);}
  b.innerHTML='<span>✏️ Lärarläge</span><span style="font-weight:400;opacity:.85">'+msg+'</span>'+
    (token?'<button class="x" id="pub-out" type="button">Logga ut</button>':'<button class="g" id="pub-in" type="button">Logga in med Google</button>')+
    '<button class="x" id="pub-end" type="button">Avsluta lärarläge</button>';
  var i=document.getElementById("pub-in"); if(i)i.onclick=login;
  var o=document.getElementById("pub-out"); if(o)o.onclick=logout;
  document.getElementById("pub-end").onclick=function(){ls("edit",null);ls("tok",null);location.href=location.pathname;};
}
function inIframe(){try{return window.self!==window.top;}catch(e){return true;}}
function sdk(){
  if(window.firebase&&firebase.auth)return Promise.resolve();
  function s(u){return new Promise(function(res,rej){var e=document.createElement("script");e.src=u;e.onload=res;e.onerror=rej;document.head.appendChild(e);});}
  return s("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js").then(function(){return s("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");});
}
function initAuth(){
  return sdk().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(CFG);
    firebase.auth().onAuthStateChanged(function(u){
      if(u){u.getIdToken().then(function(t){
          /* prova att skriva – bara lärarkontot får det enligt databasens regler */
          return fetch(DB+"/pub/check.json?auth="+encodeURIComponent(t),{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(Date.now())}).then(function(r){
            if(r.ok){token=t;ls("tok",JSON.stringify({t:t,ok:1,exp:Date.now()+50*60*1000}));setEdit(true);bar("Inloggad som "+(u.email||"lärare")+". Grått = dolt för eleverna. Klicka på Publicerad/Dold för att ändra.");}
            else{token=null;ls("tok",null);setEdit(false);bar("Kontot "+(u.email||"")+" har inte behörighet till lärarläget.");}
          });
        }).catch(function(){setEdit(false);bar("Kunde inte kontrollera inloggningen.");});}
      else{token=null;ls("tok",null);setEdit(false);bar("Logga in för att se och ändra vad som är publicerat.");}
    });
  });
}
function login(){sdk().then(function(){var p=new firebase.auth.GoogleAuthProvider();return firebase.auth().signInWithPopup(p);}).catch(function(e){var c=(e&&e.code)||String(e);var M={
 "auth/unauthorized-domain":"Domänen är inte godkänd. Lägg till ludoviccoppel-png.github.io under Authentication → Settings → Authorized domains.",
 "auth/operation-not-allowed":"Google-inloggning är inte påslagen. Slå på Google under Authentication → Sign-in method.",
 "auth/configuration-not-found":"Authentication är inte startat i Firebase. Klicka Authentication → Get started och slå på Google.",
 "auth/popup-blocked":"Webbläsaren blockerade inloggningsfönstret. Tillåt popup-fönster för sidan.",
 "auth/popup-closed-by-user":"Inloggningsfönstret stängdes innan du var klar.",
 "auth/cancelled-popup-request":"Inloggningsfönstret stängdes. Försök igen."};
 bar("Inloggningen misslyckades: "+(M[c]||c));});}
function logout(){if(window.firebase&&firebase.auth)firebase.auth().signOut();token=null;ls("tok",null);setEdit(false);bar("Utloggad.");}
function setEdit(v){ if(EDIT===v)return; EDIT=v; apply();
  document.querySelectorAll("iframe").forEach(function(f){try{f.contentWindow.location.reload();}catch(e){}}); }
function getTok(){ if(token)return token; try{var o=JSON.parse(ls("tok")||"null");if(o&&o.ok&&o.exp>Date.now())return o.t;}catch(e){} return null; }
function toggle(k){
  var t=getTok();
  if(!t){ if(inIframe()){alert("Logga in med Google i lärarlägets ruta längst ner på sidan först.");} else bar("Logga in med Google först för att kunna ändra."); return; }
  var e=enc(k),now=!isPub(k);
  STATE[e]=now; apply();
  fetch(DB+"/pub/items/"+e+".json?auth="+encodeURIComponent(t),{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(now)})
    .then(function(r){ if(!r.ok){STATE[e]=!now;apply(); if(!inIframe())bar(r.status===401||r.status===403?"Ditt konto får inte ändra (kontrollera databasens regler).":"Kunde inte spara (HTTP "+r.status+")."); } })
    .catch(function(){STATE[e]=!now;apply();});
}
function start(){
  load();
  apply();
  if(WANT&&!inIframe()){bar("Kontrollerar inloggning …");initAuth().catch(function(){bar("Kunde inte ladda Googles inloggning.");});}
  /* länkar som läggs till senare (t.ex. menyer som byggs om) */
  var tm=null; mo=new MutationObserver(function(){ if(!loaded)return; clearTimeout(tm); tm=setTimeout(apply,50); }); mo.observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
window.PUB={isPub:isPub,reload:load};
})();
