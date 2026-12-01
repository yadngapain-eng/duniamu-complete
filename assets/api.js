window.API={
  base:'https://duniamu.my.id',
  token:function(){return localStorage.getItem('token')||'';},
  req:function(path,opts){opts=opts||{};var h=Object.assign({'Content-Type':'application/json','Authorization':'Bearer '+this.token()},opts.headers||{});
    return fetch(this.base+path,Object.assign({},opts,{headers:h})).then(function(r){return r.text().then(function(t){var d;try{d=JSON.parse(t);}catch(e){d={raw:t};}if(!r.ok)throw new Error(d.error||d.message||('HTTP '+r.status));return d;});}).catch(function(e){if(window.Toast&&Toast.err)Toast.err('API: '+e.message);throw e;});
  },
  get:function(p){return this.req(p);},
  post:function(p,b){return this.req(p,{method:'POST',body:JSON.stringify(b||{})});},
  put:function(p,b){return this.req(p,{method:'PUT',body:JSON.stringify(b||{})});},
  del:function(p){return this.req(p,{method:'DELETE'});}
};