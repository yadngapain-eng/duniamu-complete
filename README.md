# Duniamu Complete

Paket halaman web + admin panel + AI writer untuk https://duniamu.my.id

## File Baru
- `read.html`, `novels.html`, `register.html`, `login.html`, `profile.html`, `reward.html`
- `creator.html`, `write.html`
- `admin.html` + `assets/admin.js` + `assets/admin.css`
- `assets/toast.js`, `assets/api.js`
- `functions/api/admin/[[path]].js` — backend admin + AI

## Deploy
1. Copy semua file ke project Cloudflare Pages `duniamu-web`
2. Atau deploy via wrangler:
```
wrangler pages deploy . --project-name=duniamu-web
```

## Environment Variables (Cloudflare Pages)
- `AI_API_KEY` = API key DeepSeek/OpenAI/Gemini
- `AI_PROVIDER` = deepseek/openai/gemini

## Tabel D1 yang Dipakai
- `users` (id, username, email, coins, is_admin, password)
- `novels` (id, title, category, synopsis, cover, user_id)
- `chapters` (id, novel_id, title, content)
- `withdraws` (id, user_id, amount, method, status, note)