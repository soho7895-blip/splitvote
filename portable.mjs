import {readFile,writeFile} from 'node:fs/promises';
const read=file=>readFile(new URL('public/'+file,import.meta.url),'utf8');
let html=(await read('index.html')).replace('<link rel="stylesheet" href="style.css">','<style>'+await read('style.css')+'</style>');
for(const src of ['model.js','ui.js']){
  const code=await read(src);
  html=html.replace('<script src="'+src+'"></script>',()=>'<script>'+code+'</script>');
}
await writeFile(new URL('Splitvote.html',import.meta.url),html,'utf8');
