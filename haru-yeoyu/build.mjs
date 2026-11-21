import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('./dist/'+name,import.meta.url),'utf8');
const html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>').replace('<script src="core.js"></script>',()=>'<script>'+read('core.js')+'</script>').replace('<script src="app.js"></script>',()=>'<script>'+read('app.js')+'</script>');
fs.writeFileSync(new URL('../한달채움.html',import.meta.url),html);
console.log('한달채움.html 생성 완료');
