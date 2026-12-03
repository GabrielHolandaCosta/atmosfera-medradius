import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,cpSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

if (process.platform === 'win32') test('inicializador Windows cria a conta e reinicia com os dados salvos', {timeout: 25000}, async () => {
 const dir=mkdtempSync(join(tmpdir(),'atmosfera-bat-'));
 for (const f of ['server.js','Iniciar Atmosfera.bat','public']) cpSync(join(process.cwd(),f),join(dir,f),{recursive:true});
 const run=async(first)=>{
  const child=spawn('cmd.exe',['/d','/c','Iniciar Atmosfera.bat'],{cwd:dir,env:{...process.env,DATA_DIR:join(dir,'data'),ATMOSFERA_NO_BROWSER:'1',ATMOSFERA_TEST:'1',ADMIN_USERNAME:'',ADMIN_PASSWORD:''},windowsHide:true});
  let output='', sentUser=false,sentPass=false,serverPid;
  try {
   const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Inicializador não iniciou: '+output)),9000);
    child.on('error',reject);child.on('exit',code=>reject(Error('Inicializador encerrou ('+code+'): '+output)));
    const receive=chunk=>{output+=chunk.toString();if(first&&!sentUser&&output.includes('Login do administrador:')){sentUser=true;child.stdin.write('admin_teste\r\n')}if(first&&!sentPass&&output.includes('Senha do administrador:')){sentPass=true;child.stdin.write('senha-de-teste-123\r\n')}const m=output.match(/http:\/\/localhost:(\d+)/), pid=output.match(/Processo de teste: (\d+)/);if(m&&pid){serverPid=Number(pid[1]);clearTimeout(timer);resolve('http://127.0.0.1:'+m[1])}};
    child.stdout.on('data',receive);child.stderr.on('data',receive);
   });
   const config=await (await fetch(url+'/api/config')).json();assert.equal(config.configured,true);
   const response=await fetch(url+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'admin_teste',password:'senha-de-teste-123'})});assert.equal(response.status,200);
   if(!first)assert.ok(!output.includes('Login do administrador:'),'não deve recriar administrador');
  } finally {if(serverPid)try{process.kill(serverPid)}catch{} child.stdin.end(); child.kill(); child.stdout.destroy(); child.stderr.destroy();}
 };
 try {await run(true);await run(false)} finally {for(let i=0;i<10;i++){try{rmSync(dir,{recursive:true,force:true});break}catch{await new Promise(r=>setTimeout(r,100))}}}
});

