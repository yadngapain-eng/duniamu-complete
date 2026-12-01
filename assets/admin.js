(function(){
var app=document.getElementById('app');
var token=localStorage.getItem('token');
if(!token){app.innerHTML='<div class="card"><h2>⚠️ Belum Login</h2><p><a href="/login.html">Login dulu</a> lalu kembali.</p></div>';return;}
document.getElementById('whoami').textContent='👤 '+(localStorage.getItem('username')||'Admin');
var tabs=document.querySelectorAll('.tabs button');
tabs.forEach(function(b){b.onclick=function(){tabs.forEach(function(x){x.classList.remove('active');});b.classList.add('active');
var m={dashboard:renderDashboard,withdraw:renderWithdraw,novels:renderNovels,users:renderUsers,ai:renderAI};
if(m[b.dataset.tab])m[b.dataset.tab]();};});
function renderDashboard(){
app.innerHTML='<div class="card">Memuat...</div>';
API.get('/api/admin/stats').then(function(d){
app.innerHTML='<div class="grid">'+
'<div class="stat"><h3>'+(d.users||0)+'</h3><p>User</p></div>'+
'<div class="stat"><h3>'+(d.novels||0)+'</h3><p>Novel</p></div>'+
'<div class="stat"><h3>'+(d.chapters||0)+'</h3><p>Bab</p></div>'+
'<div class="stat"><h3>'+(d.pending_withdraw||0)+'</h3><p>Withdraw</p></div>'+
'<div class="stat"><h3>'+(d.total_coins||0)+'</h3><p>Koin</p></div></div>';
}).catch(function(e){app.innerHTML='<div class="card"><h2>❌</h2><p>'+e.message+'</p><p style="font-size:.85rem;color:#888">Endpoint /api/admin/stats belum ada.</p></div>';});}
function renderWithdraw(){
app.innerHTML='<div class="card">Memuat...</div>';
API.get('/api/admin/withdraws').then(function(d){
var list=d.withdraws||d.data||[];
if(!list.length){app.innerHTML='<div class="card"><h2>💰 Withdraw</h2><div class="empty">Tidak ada</div></div>';return;}
var rows='';
list.forEach(function(w){var st=(w.status||'pending').toLowerCase();
var badge=st==='pending'?'badge-pend':(st==='approved'?'badge-ok':'badge-err');
var aksi=st==='pending'?'<button class="btn btn-ok btn-sm" data-act="approve" data-id="'+w.id+'">✅</button> <button class="btn btn-err btn-sm" data-act="reject" data-id="'+w.id+'">❌</button>':'—';
rows+='<tr><td>#'+w.id+'</td><td>'+(w.username||w.user_id)+'</td><td>'+Number(w.amount||0).toLocaleString('id-ID')+'</td><td>'+(w.method||'-')+'</td><td><span class="badge '+badge+'">'+st+'</span></td><td>'+aksi+'</td></tr>';});
app.innerHTML='<div class="card"><h2>💰 Permintaan Withdraw</h2><table><thead><tr><th>ID</th><th>User</th><th>Jumlah</th><th>Metode</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
app.querySelectorAll('[data-act]').forEach(function(btn){
btn.onclick=function(){var id=btn.dataset.id,act=btn.dataset.act;
var note=act==='reject'?prompt('Alasan:'):null;
if(act==='reject'&&!note)return;
Toast.confirm('Yakin '+act+' #'+id+'?').then(function(ok){if(!ok)return;
API.post('/api/admin/withdraw/'+id+'/'+act,{note:note}).then(function(){Toast.ok('OK');renderWithdraw();}).catch(function(e){Toast.err(e.message);});});};});
}).catch(function(e){app.innerHTML='<div class="card"><h2>❌</h2><p>'+e.message+'</p></div>';});}
function renderNovels(){
app.innerHTML='<div class="card">Memuat...</div>';
API.get('/api/admin/novels').then(function(d){
var list=d.novels||d.data||[];
var rows='';
list.forEach(function(n){
rows+='<tr><td>#'+n.id+'</td><td><b>'+n.title+'</b><br><small style="color:#888">'+(n.category||'-')+'</small></td><td>'+(n.author||n.username||'-')+'</td><td>'+(n.chapters||0)+'</td>'+
'<td><button class="btn btn-pri btn-sm" data-act="edit" data-id="'+n.id+'">✏️</button> <button class="btn btn-err btn-sm" data-act="del" data-id="'+n.id+'" data-title="'+n.title+'">🗑️</button></td></tr>';});
app.innerHTML='<div class="card"><h2>📚 Novel <button class="btn btn-ok btn-sm" id="add-novel" style="float:right">➕ Tambah</button></h2>'+
'<table><thead><tr><th>ID</th><th>Judul</th><th>Penulis</th><th>Bab</th><th>Aksi</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5" class="empty">Kosong</td></tr>')+'</tbody></table></div>';
document.getElementById('add-novel').onclick=function(){showNovelForm(null);};
app.querySelectorAll('[data-act="del"]').forEach(function(b){
b.onclick=function(){Toast.confirm('Hapus "'+b.dataset.title+'"?').then(function(ok){if(!ok)return;
API.del('/api/admin/novel/'+b.dataset.id).then(function(){Toast.ok('Dihapus');renderNovels();}).catch(function(e){Toast.err(e.message);});});};});
app.querySelectorAll('[data-act="edit"]').forEach(function(b){
b.onclick=function(){var n=list.filter(function(x){return String(x.id)===String(b.dataset.id);})[0];showNovelForm(n);};});
}).catch(function(e){app.innerHTML='<div class="card"><h2>❌</h2><p>'+e.message+'</p></div>';});}
function showNovelForm(novel){
var isEdit=!!novel;
var cats=['Horor','Thriller','Misteri','Urban Legend','Romance','Fantasi','Drama'];
var catOpts=cats.map(function(c){return '<option '+(novel&&novel.category===c?'selected':'')+'>'+c+'</option>';}).join('');
app.innerHTML='<div class="card"><h2>'+(isEdit?'✏️ Edit':'➕ Tambah')+' Novel</h2>'+
'<label>Judul</label><input id="f-title" value="'+(novel?String(novel.title).replace(/"/g,'&quot;'):'')+'">'+
'<label>Kategori</label><select id="f-cat">'+catOpts+'</select>'+
'<label>Sinopsis</label><textarea id="f-syn">'+(novel?(novel.synopsis||''):'')+'</textarea>'+
'<label>Cover URL</label><input id="f-cover" value="'+(novel?(novel.cover||''):'')+'">'+
'<div class="row"><button class="btn btn-ok" id="save">💾 Simpan</button><button class="btn btn-warn" id="cancel">↩️ Batal</button></div></div>';
document.getElementById('cancel').onclick=renderNovels;
document.getElementById('save').onclick=function(){
var body={title:document.getElementById('f-title').value.trim(),category:document.getElementById('f-cat').value,synopsis:document.getElementById('f-syn').value.trim(),cover:document.getElementById('f-cover').value.trim()};
if(!body.title)return Toast.warn('Judul wajib');
var p=isEdit?API.put('/api/admin/novel/'+novel.id,body):API.post('/api/admin/novel',body);
p.then(function(){Toast.ok('OK');renderNovels();}).catch(function(e){Toast.err(e.message);});};}
function renderUsers(){
app.innerHTML='<div class="card">Memuat...</div>';
API.get('/api/admin/users').then(function(d){
var list=d.users||d.data||[];
var rows='';
list.forEach(function(u){
rows+='<tr><td>#'+u.id+'</td><td><b>'+u.username+'</b><br><small style="color:#888">'+(u.email||'-')+'</small></td><td>'+(u.coins||0)+'</td>'+
'<td><button class="btn btn-warn btn-sm" data-act="coin" data-id="'+u.id+'">💰</button> <button class="btn btn-err btn-sm" data-act="ban" data-id="'+u.id+'">🚫</button></td></tr>';});
app.innerHTML='<div class="card"><h2>👥 User</h2><table><thead><tr><th>ID</th><th>User</th><th>Koin</th><th>Aksi</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4" class="empty">Kosong</td></tr>')+'</tbody></table></div>';
app.querySelectorAll('[data-act="coin"]').forEach(function(b){
b.onclick=function(){var n=parseInt(prompt('Tambah koin:'));if(!n)return;
API.post('/api/admin/user/'+b.dataset.id+'/coins',{amount:n}).then(function(){Toast.ok('OK');renderUsers();}).catch(function(e){Toast.err(e.message);});};});
app.querySelectorAll('[data-act="ban"]').forEach(function(b){
b.onclick=function(){Toast.confirm('Ban?').then(function(ok){if(!ok)return;
API.post('/api/admin/user/'+b.dataset.id+'/ban',{}).then(function(){Toast.ok('Banned');renderUsers();}).catch(function(e){Toast.err(e.message);});});};});
}).catch(function(e){app.innerHTML='<div class="card"><h2>❌</h2><p>'+e.message+'</p></div>';});}
function renderAI(){
app.innerHTML='<div class="ai-box"><b>🤖 AI Writer</b> — AI tulis novel/bab & simpan ke DB.</div>'+
'<div class="card"><h2>⚙️ Mode</h2>'+
'<label>Aksi</label><select id="ai-mode"><option value="novel">📚 Buat Novel Baru</option><option value="chapter">✍️ Tambah Bab</option><option value="delete">🗑️ Hapus Novel</option></select>'+
'<div id="ai-novel-pick"></div>'+
'<label>Instruksi</label><textarea id="ai-prompt" placeholder="Contoh: Novel horor rumah kosong, tokoh Rina, nuansa mistis..."></textarea>'+
'<div class="row"><button class="btn btn-pri" id="ai-run">🚀 Jalankan</button><button class="btn btn-warn" id="ai-clear">🧹 Reset</button></div>'+
'<div id="ai-result" style="margin-top:1rem"></div></div>';
var modeSel=document.getElementById('ai-mode');var pickDiv=document.getElementById('ai-novel-pick');
function refreshPick(){if(modeSel.value!=='chapter'){pickDiv.innerHTML='';return;}
pickDiv.innerHTML='<label>Pilih Novel</label><select id="ai-novel-id"><option>Memuat...</option></select>';
API.get('/api/admin/novels').then(function(d){var list=d.novels||[];
pickDiv.innerHTML='<label>Pilih Novel</label><select id="ai-novel-id">'+list.map(function(n){return '<option value="'+n.id+'">#'+n.id+' — '+n.title+'</option>';}).join('')+'</select>';});}
modeSel.onchange=refreshPick;
document.getElementById('ai-clear').onclick=function(){document.getElementById('ai-prompt').value='';document.getElementById('ai-result').innerHTML='';};
document.getElementById('ai-run').onclick=function(){
var mode=modeSel.value;var prompt=document.getElementById('ai-prompt').value.trim();
if(!prompt)return Toast.warn('Isi instruksi');
var result=document.getElementById('ai-result');result.innerHTML='<p>⏳ AI menulis...</p>';
var body={mode:mode,prompt:prompt};
if(mode==='chapter'){var sel=document.getElementById('ai-novel-id');if(!sel||!sel.value)return Toast.warn('Pilih novel');body.novel_id=sel.value;}
API.post('/api/admin/ai',body).then(function(d){
result.innerHTML='<div class="card"><h3>✅ Sukses</h3><pre style="white-space:pre-wrap;background:#f9fafb;padding:.75rem;border-radius:8px;font-size:.85rem">'+JSON.stringify(d,null,2)+'</pre></div>';
Toast.ok('AI OK: '+(d.action||mode));
}).catch(function(e){result.innerHTML='<div class="card"><h3>❌ Gagal</h3><p>'+e.message+'</p><p style="font-size:.85rem;color:#888">Endpoint POST /api/admin/ai belum ada di Worker.</p></div>';});};
refreshPick();}
renderDashboard();
})();