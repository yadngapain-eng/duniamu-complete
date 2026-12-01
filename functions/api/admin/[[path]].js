// Cloudflare Pages Function — /api/admin/*
// Worker duniamu-api yang handle semua endpoint admin + AI

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/admin\/?/, '');
  const method = request.method;

  const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, PUT, DELETE, OPTIONS'};
  if (method === 'OPTIONS') return new Response(null, {headers: cors});

  const json = (d, s) => new Response(JSON.stringify(d), {status: s||200, headers: Object.assign({'Content-Type':'application/json'}, cors)});
  const err = (m, s) => json({error: m}, s||400);

  const auth = request.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) return err('Missing token', 401);
  const user = await verifyAdmin(token, env);
  if (!user) return err('Unauthorized / bukan admin', 403);

  try {
    if (method === 'GET' && path === 'stats') {
      const u = await env.DB.prepare('SELECT COUNT(*) c FROM users').first().catch(()=>({c:0}));
      const n = await env.DB.prepare('SELECT COUNT(*) c FROM novels').first().catch(()=>({c:0}));
      const c = await env.DB.prepare('SELECT COUNT(*) c FROM chapters').first().catch(()=>({c:0}));
      const w = await env.DB.prepare("SELECT COUNT(*) c FROM withdraws WHERE status='pending'").first().catch(()=>({c:0}));
      const k = await env.DB.prepare('SELECT COALESCE(SUM(coins),0) c FROM users').first().catch(()=>({c:0}));
      return json({users:u.c, novels:n.c, chapters:c.c, pending_withdraw:w.c, total_coins:k.c});
    }
    if (method === 'GET' && path === 'withdraws') {
      const r = await env.DB.prepare('SELECT w.*, u.username FROM withdraws w LEFT JOIN users u ON u.id=w.user_id ORDER BY w.id DESC LIMIT 100').all();
      return json({withdraws: r.results || []});
    }
    let m = path.match(/^withdraw\/(\d+)\/(approve|reject)$/);
    if (method === 'POST' && m) {
      let b = {}; try { b = await request.json(); } catch(e){}
      const st = m[2] === 'approve' ? 'approved' : 'rejected';
      await env.DB.prepare('UPDATE withdraws SET status=?, note=? WHERE id=?').bind(st, b.note||null, m[1]).run();
      return json({ok: true, status: st});
    }
    if (method === 'GET' && path === 'novels') {
      const r = await env.DB.prepare('SELECT n.*, u.username as author, (SELECT COUNT(*) FROM chapters c WHERE c.novel_id=n.id) as chapters FROM novels n LEFT JOIN users u ON u.id=n.user_id ORDER BY n.id DESC LIMIT 200').all();
      return json({novels: r.results || []});
    }
    if (method === 'POST' && path === 'novel') {
      const b = await request.json();
      if (!b.title) return err('Judul wajib');
      const r = await env.DB.prepare('INSERT INTO novels (title, category, synopsis, cover, user_id, created_at) VALUES (?,?,?,?,?,CURRENT_TIMESTAMP)').bind(b.title, b.category||'-', b.synopsis||'', b.cover||'', user.id).run();
      return json({ok: true, id: r.meta.last_row_id});
    }
    m = path.match(/^novel\/(\d+)$/);
    if (m && method === 'PUT') {
      const b = await request.json();
      await env.DB.prepare('UPDATE novels SET title=?, category=?, synopsis=?, cover=? WHERE id=?').bind(b.title, b.category, b.synopsis, b.cover, m[1]).run();
      return json({ok: true});
    }
    if (m && method === 'DELETE') {
      await env.DB.prepare('DELETE FROM chapters WHERE novel_id=?').bind(m[1]).run();
      await env.DB.prepare('DELETE FROM novels WHERE id=?').bind(m[1]).run();
      return json({ok: true});
    }
    if (method === 'GET' && path === 'users') {
      const r = await env.DB.prepare('SELECT id, username, email, coins, is_admin FROM users ORDER BY id DESC LIMIT 200').all();
      return json({users: r.results || []});
    }
    m = path.match(/^user\/(\d+)\/coins$/);
    if (m && method === 'POST') {
      const b = await request.json();
      const amt = parseInt(b.amount||0);
      if (!amt) return err('amount invalid');
      await env.DB.prepare('UPDATE users SET coins = COALESCE(coins,0) + ? WHERE id=?').bind(amt, m[1]).run();
      return json({ok: true});
    }
    m = path.match(/^user\/(\d+)\/ban$/);
    if (m && method === 'POST') {
      await env.DB.prepare('DELETE FROM users WHERE id=?').bind(m[1]).run();
      return json({ok: true});
    }
    if (method === 'POST' && path === 'ai') {
      const b = await request.json();
      const mode = b.mode, prompt = b.prompt;
      if (!prompt) return err('prompt kosong');
      const ai = await callAI(mode, prompt, b.novel_id, env);
      if (!ai.ok) return err('AI error: ' + ai.error, 500);
      if (mode === 'novel') {
        const title = ai.data.title || ('Novel AI ' + Date.now());
        const syn = ai.data.synopsis || '';
        const cat = ai.data.category || 'Horor';
        const ct = ai.data.chapter_title || 'Bab 1';
        const cc = ai.data.chapter_content || '';
        const ins = await env.DB.prepare('INSERT INTO novels (title, category, synopsis, cover, user_id, created_at) VALUES (?,?,?,?,?,CURRENT_TIMESTAMP)').bind(title, cat, syn, '', user.id).run();
        const nid = ins.meta.last_row_id;
        if (cc) await env.DB.prepare('INSERT INTO chapters (novel_id, title, content, created_at) VALUES (?,?,?,CURRENT_TIMESTAMP)').bind(nid, ct, cc).run();
        return json({ok: true, action: 'novel', novel_id: nid, title: title});
      }
      if (mode === 'chapter') {
        if (!b.novel_id) return err('novel_id wajib');
        const ct = ai.data.title || ('Bab ' + Date.now());
        const cc = ai.data.content || '';
        if (!cc) return err('AI tidak menghasilkan content');
        const ins = await env.DB.prepare('INSERT INTO chapters (novel_id, title, content, created_at) VALUES (?,?,?,CURRENT_TIMESTAMP)').bind(b.novel_id, ct, cc).run();
        return json({ok: true, action: 'chapter', chapter_id: ins.meta.last_row_id, title: ct});
      }
      if (mode === 'delete') {
        const target = ai.data.title_to_delete || prompt;
        const found = await env.DB.prepare('SELECT id, title FROM novels WHERE title LIKE ? LIMIT 1').bind('%' + target + '%').first();
        if (!found) return err('Novel tidak ditemukan: ' + target, 404);
        await env.DB.prepare('DELETE FROM chapters WHERE novel_id=?').bind(found.id).run();
        await env.DB.prepare('DELETE FROM novels WHERE id=?').bind(found.id).run();
        return json({ok: true, action: 'delete', deleted_id: found.id, deleted_title: found.title});
      }
      return err('mode tidak dikenal');
    }
    return err('Endpoint tidak ditemukan: ' + method + ' /' + path, 404);
  } catch(e) { return err('Server error: ' + e.message, 500); }
}

async function verifyAdmin(token, env) {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')));
    const uid = payload.id || payload.user_id || payload.sub;
    if (!uid) return null;
    const u = await env.DB.prepare('SELECT id, username, is_admin FROM users WHERE id=?').bind(uid).first();
    if (!u || !u.is_admin) return null;
    return u;
  } catch(e) { return null; }
}

async function callAI(mode, prompt, novelId, env) {
  const key = env.AI_API_KEY;
  if (!key) return {ok: false, error: 'AI_API_KEY belum diset'};
  const provider = env.AI_PROVIDER || 'deepseek';
  let sys = '';
  if (mode === 'novel') sys = 'Kamu penulis novel. Balas JSON: {"title":"...","category":"Horor|Thriller|Misteri|Romance|Fantasi|Drama","synopsis":"...","chapter_title":"Bab 1 ...","chapter_content":"..."} tanpa markdown.';
  else if (mode === 'chapter') sys = 'Kamu penulis novel. Lanjutkan cerita. Balas JSON: {"title":"Bab N ...","content":"..."} tanpa markdown.';
  else if (mode === 'delete') sys = 'Balas JSON: {"title_to_delete":"<judul>"} tanpa markdown.';
  let endpoint, body;
  if (provider === 'openai') {
    endpoint = 'https://api.openai.com/v1/chat/completions';
    body = {model: 'gpt-4o-mini', messages: [{role:'system',content:sys},{role:'user',content:prompt}], temperature: 0.8};
  } else if (provider === 'gemini') {
    endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=' + key;
    body = {contents: [{parts: [{text: sys + '\n\n' + prompt}]}]};
  } else {
    endpoint = 'https://api.deepseek.com/chat/completions';
    body = {model: 'deepseek-chat', messages: [{role:'system',content:sys},{role:'user',content:prompt}], temperature: 0.8};
  }
  const headers = {'Content-Type': 'application/json'};
  if (provider !== 'gemini') headers['Authorization'] = 'Bearer ' + key;
  const res = await fetch(endpoint, {method: 'POST', headers: headers, body: JSON.stringify(body)});
  const txt = await res.text();
  if (!res.ok) return {ok: false, error: 'HTTP ' + res.status + ': ' + txt.slice(0,200)};
  let content = '';
  try {
    const j = JSON.parse(txt);
    if (provider === 'gemini') content = j.candidates[0].content.parts[0].text;
    else content = j.choices[0].message.content;
  } catch(e) { return {ok: false, error: 'Parse error: ' + txt.slice(0,200)}; }
  content = content.replace(/```json/g,'').replace(/```/g,'').trim();
  try { return {ok: true, data: JSON.parse(content)}; }
  catch(e) { return {ok: false, error: 'AI tidak balas JSON valid: ' + content.slice(0,200)}; }
}