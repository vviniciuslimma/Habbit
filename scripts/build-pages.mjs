import fs from 'node:fs';
import {createHash} from 'node:crypto';
fs.mkdirSync('docs',{recursive:true});
for(const name of ['app.js','eevee.js','style.css','design.css','sync.js','theme.js','mobile.js','tasks.js','goals.js','goals.css','lavender.css','map.js','map.css'])fs.copyFileSync('dist/'+name,'docs/'+name);
fs.cpSync('dist/fonts','docs/fonts',{recursive:true});
fs.copyFileSync('pages/auth.js','docs/auth.js');
let html=fs.readFileSync('dist/index.html','utf8').replace('<body>','<body class="auth-locked">').replace('<script src="sync.js"></script>','<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js"></script><script src="auth.js"></script><script src="sync.js"></script>');
html=html.replace(/(src|href)="([a-z-]+\.(?:js|css))"/g,(match,attribute,name)=>{const hash=createHash('sha256').update(fs.readFileSync('docs/'+name)).digest('hex').slice(0,12);return `${attribute}="${name}?v=${hash}"`;});
fs.writeFileSync('docs/index.html',html);fs.writeFileSync('docs/.nojekyll','');console.log('GitHub Pages generated in docs/.');


