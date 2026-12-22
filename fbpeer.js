/* fbpeer.js – enkel ersättning för PeerJS som går via Firebase Realtime Database (REST + EventSource).
   Samma gränssnitt som PeerJS-delarna som Jeopardy använder: new Peer(id), peer.on(...), peer.connect(id), conn.send/on. */
(function(){
"use strict";
var CAND=window.FBDB?[window.FBDB]:["https://matte7b-8b4fd-default-rtdb.europe-west1.firebasedatabase.app","https://matte7b-8b4fd-default-rtdb.firebaseio.com","https://matte7b-8b4fd-default-rtdb.asia-southeast1.firebasedatabase.app"];
var DB=CAND[0],ready=null,lastErr="";
/* Hitta vilken databasadress som svarar */
function findDB(){
  if(ready)return ready;
  ready=new Promise(function(res,rej){
    var i=0;
    (function next(){
      if(i>=CAND.length){ready=null;rej(new Error(lastErr||"ingen databas svarar"));return;}
      var u=CAND[i++];
      fetch(u+"/jp/0000/host.json",{cache:"no-store"}).then(function(r){
        if(r.ok){DB=u;res(u);}else{lastErr="HTTP "+r.status+(r.status===401||r.status===403?" (databasens regler stoppar)":r.status===404?" (databasen finns inte)":"");
          if(r.status===401||r.status===403){DB=u;rej(new Error(lastErr));ready=null;return;} next();}
      }).catch(function(e){lastErr="nätverket nådde inte "+u.replace("https://","");next();});
    })();
  });
  return ready;
}
var PREFIX="matte7b-jp-", STALE=3*3600*1000, PING=15000, DEAD=50000;

function Emitter(){this._h={};}
Emitter.prototype.on=function(e,f){(this._h[e]=this._h[e]||[]).push(f);return this;};
Emitter.prototype.emit=function(e){var a=Array.prototype.slice.call(arguments,1);(this._h[e]||[]).forEach(function(f){try{f.apply(null,a);}catch(x){console.error(x);}});};

function url(p){return DB+"/jp/"+p+".json";}
function req(method,p,body){
  return findDB().then(function(){return fetch(url(p),{method:method,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)})
    .then(function(r){if(!r.ok)throw new Error("HTTP "+r.status+(r.status===401||r.status===403?" (databasens regler stoppar)":""));return r.json();});});
}
function codeOf(id){return String(id||"").replace(PREFIX,"");}
function rid(){return Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);}

/* Lyssna på en lista med meddelanden (push-nycklar). onMsg(key,val) anropas en gång per nytt meddelande i ordning. */
function listen(path,onMsg,onErr){
  var seen={}, es;
  function handle(ev){
    var d; try{d=JSON.parse(ev.data);}catch(e){return;}
    if(!d)return;
    if(d.path==="/"){ if(d.data&&typeof d.data==="object")Object.keys(d.data).sort().forEach(function(k){if(!seen[k]){seen[k]=1;onMsg(k,d.data[k]);}}); }
    else{ var k=d.path.replace(/^\//,"").split("/")[0]; if(k&&!seen[k]&&d.data!==null){seen[k]=1;onMsg(k,d.data);} }
  }
  try{ es=new EventSource(url(path)); }catch(e){ if(onErr)onErr(e); return {close:function(){}}; }
  es.onerror=function(){ if(es.readyState===2&&onErr)onErr(new Error("strömmen stängdes")); };
  es.addEventListener("put",handle); es.addEventListener("patch",function(ev){
    var d; try{d=JSON.parse(ev.data);}catch(e){return;}
    if(d&&d.data&&typeof d.data==="object")Object.keys(d.data).sort().forEach(function(k){if(!seen[k]&&d.data[k]!==null){seen[k]=1;onMsg(k,d.data[k]);}});
  });
  es.addEventListener("cancel",function(){if(onErr)onErr(new Error("cancel"));});
  es.addEventListener("auth_revoked",function(){if(onErr)onErr(new Error("auth"));});
  return es;
}

function Conn(peer,code,cid,isHost){
  Emitter.call(this); this.peer=peer; this.code=code; this.cid=cid; this.isHost=isHost; this.open=false; this.last=Date.now(); this._q=Promise.resolve();
}
Conn.prototype=Object.create(Emitter.prototype);
Conn.prototype.send=function(m){
  var self=this, path=this.isHost?(this.code+"/out/"+this.cid):(this.code+"/in"), body=this.isHost?{m:m}:{from:this.cid,m:m};
  this._q=this._q.then(function(){return req("POST",path,body);}).catch(function(e){self.emit("error",e);});
};
Conn.prototype.close=function(){ if(!this.open)return; this.open=false; this.emit("close"); };

function Peer(id){
  Emitter.call(this); var self=this; this.conns={}; this.destroyed=false;
  if(id){ /* tavlan */
    this.code=codeOf(id);
    req("GET",this.code+"/host").then(function(h){
      if(h&&h.ts&&Date.now()-h.ts<STALE){ self.emit("error",{type:"unavailable-id"}); return; }
      return req("PUT",self.code,{host:{ts:Date.now()}}).then(function(){
        self.id=id; self.emit("open",id);
        self._es=listen(self.code+"/in",function(k,v){self._hostMsg(v);},function(){self.emit("error",{type:"network"});});
        self._t=setInterval(function(){
          req("PATCH",self.code+"/host",{ts:Date.now()}).catch(function(){});
          Object.keys(self.conns).forEach(function(c){var x=self.conns[c]; if(x.open&&Date.now()-x.last>DEAD)x.close();});
        },PING);
      });
    }).catch(function(e){ self.emit("error",{type:"network",message:String(e&&e.message||e)}); });
  } else { /* lag-enhet */
    this.cid=rid(); setTimeout(function(){self.id=self.cid;self.emit("open",self.cid);},0);
  }
}
Peer.prototype=Object.create(Emitter.prototype);
Peer.prototype._hostMsg=function(v){
  if(!v||!v.from)return; var c=this.conns[v.from], m=v.m||{};
  if(!c){ if(m.t==="bye")return; c=this.conns[v.from]=new Conn(this,this.code,v.from,true); this.emit("connection",c); c.open=true; c.emit("open"); }
  c.last=Date.now();
  if(m.t==="hello"||m.t==="ping"){ if(!c.open){c.open=true;c.emit("open");} return; }
  if(m.t==="bye"){ c.close(); return; }
  c.emit("data",m);
};
Peer.prototype.connect=function(id){
  var self=this, code=codeOf(id), c=new Conn(this,code,this.cid,false);
  req("GET",code+"/host").then(function(h){
    if(!h||!h.ts||Date.now()-h.ts>STALE){ self.emit("error",{type:"peer-unavailable"}); return; }
    c._es=listen(code+"/out/"+self.cid,function(k,v){ if(v&&v.m)c.emit("data",v.m); },function(){c.close();});
    c.send({t:"hello"}); c.open=true; c.emit("open");
    c._t=setInterval(function(){ if(c.open)c.send({t:"ping"}); },PING);
    window.addEventListener("pagehide",function(){ try{navigator.sendBeacon&&0;}catch(e){} });
  }).catch(function(e){ self.emit("error",{type:"network",message:String(e&&e.message||e)}); });
  return c;
};
Peer.prototype.reconnect=function(){};
Peer.prototype.destroy=function(){ this.destroyed=true; if(this._es)this._es.close(); if(this._t)clearInterval(this._t); };
window.Peer=Peer; window.FBPeer=Peer;
/* Enkel åtkomst för andra sidor (minitavlor) */
window.FB={findDB:findDB,req:req,url:url,
  /* Lyssna på en sökväg: cb(relPath,data) för varje ändring ("/" = hela) */
  watch:function(path,cb,onErr){var es=null,closed=false;
    findDB().then(function(){ if(closed)return; es=new EventSource(url(path));
      var h=function(ev){var d;try{d=JSON.parse(ev.data);}catch(e){return;} if(d)cb(d.path,d.data,ev.type);};
      es.addEventListener("put",h);es.addEventListener("patch",h);
      es.onerror=function(){if(es.readyState===2&&onErr)onErr(new Error("strömmen stängdes"));};
    }).catch(function(e){if(onErr)onErr(e);});
    return {close:function(){closed=true;if(es)es.close();}};}};
})();
