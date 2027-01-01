import fs from 'node:fs';
const assets={};for(const [path,file,type]of [['/','index.html','text/html; charset=utf-8'],['/index.html','index.html','text/html; charset=utf-8'],['/map.css','map.css','text/css; charset=utf-8'],['/map.js','map.js','text/javascript; charset=utf-8'],['/app.js','app.js','text/javascript; charset=utf-8'],['/design.css','design.css','text/css; charset=utf-8'],['/lavender.css','lavender.css','text/css; charset=utf-8'],['/style.css','style.css','text/css; charset=utf-8'],['/sync.js','sync.js','text/javascript; charset=utf-8'],['/theme.js','theme.js','text/javascript; charset=utf-8'],['/mobile.js','mobile.js','text/javascript; charset=utf-8'],['/tasks.js','tasks.js','text/javascript; charset=utf-8'],['/goals.js','goals.js','text/javascript; charset=utf-8'],['/goals.css','goals.css','text/css; charset=utf-8']])assets[path]={body:fs.readFileSync('dist/'+file,'utf8'),type};
for(const name of fs.readdirSync('dist/fonts').filter(f=>f.endsWith('.ttf'))){
 const file='/fonts/'+name;
 assets[file]={body:fs.readFileSync('dist'+file).toString('base64'),type:'font/ttf',binary:true};
}
fs.mkdirSync('dist/server',{recursive:true});fs.writeFileSync('dist/server/index.js',fs.readFileSync('server/index.mjs','utf8')+'\nexport default makeWorker('+JSON.stringify(assets)+');\n');
console.log('Worker and embedded assets built.');
