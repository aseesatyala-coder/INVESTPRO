# InvestPro Complete Upload Guide (No Coding Required)

1. **Supabase.com** లో కొత్త ప్రాజెక్ట్ ఓపెన్ చేసి -> **SQL Editor** లో `supabase-schema.sql` లోని కోడ్ పేస్ట్ చేసి **Run** నొక్కండి.
2. **Project Settings -> API** నుండి `Project URL` మరియు `anon public key` కాపీ చేసుకోండి.
3. **GitHub.com** లో కొత్త Repository క్రియేట్ చేసి -> ఈ ఫోల్డర్‌లోని అన్ని ఫైల్స్ (`app`, `lib`, `package.json`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `next.config.mjs`) అప్‌లోడ్ చేయండి.
4. **Vercel.com** లో ఆ GitHub ప్రాజెక్ట్‌ను Import చేసి, Environment Variables లో `NEXT_PUBLIC_SUPABASE_URL` మరియు `NEXT_PUBLIC_SUPABASE_ANON_KEY` ఇచ్చి **Deploy** నొక్కండి.
5. **Admin Login:** ID: `admin` | Password: `admin123`
