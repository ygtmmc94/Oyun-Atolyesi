const fs=require('fs')
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
const html=read('index.html').replace(/<script src=([^>]+)><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>')
fs.writeFileSync(__dirname+'/Oyna.html',html.replace('<!doctype html>','<!doctype html><!--\n'+read('LICENSE')+'\n-->'))
