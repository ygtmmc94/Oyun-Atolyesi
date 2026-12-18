const fs=require('fs')
let html=fs.readFileSync(__dirname+'/index.html','utf8')
for(let name of ['game','notebook','art'])html=html.replace('<script src="'+name+'.js"></script>',()=>'<script>'+fs.readFileSync(__dirname+'/'+name+'.js','utf8')+'</script>')
fs.writeFileSync(__dirname+'/Oyna.html',html)
