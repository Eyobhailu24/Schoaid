import { createServer } from 'node:http';
import { createConnection } from 'node:net';
import { createHash,timingSafeEqual } from 'node:crypto';

const token=process.env.FILE_SCAN_TOKEN?.trim();
if(!token)throw new Error('Set FILE_SCAN_TOKEN for the scanner.');
const tokenHash=createHash('sha256').update('Bearer '+token).digest();
async function scan(bytes:Buffer):Promise<boolean>{
 return new Promise((resolve,reject)=>{
  const socket=createConnection({host:process.env.CLAMAV_HOST||'127.0.0.1',port:Number(process.env.CLAMAV_PORT)||3310});
  socket.setTimeout(60000,()=>socket.destroy(new Error('Scan timed out.')));
  let reply='';
  socket.on('connect',()=>{
   socket.write('zINSTREAM\0');
   for(let offset=0;offset<bytes.length;offset+=65536){
    const chunk=bytes.subarray(offset,offset+65536),length=Buffer.alloc(4);length.writeUInt32BE(chunk.length);
    socket.write(length);socket.write(chunk);
   }
   socket.write(Buffer.alloc(4));
  });
  socket.on('data',chunk=>{
   reply+=chunk.toString('utf8');
   if(reply.length>4096)socket.destroy(new Error('Invalid scanner response.'));
   if(reply.includes('\0')){resolve(reply.trim().replace(/\0/g,'').endsWith(': OK'));socket.end();}
  });
  socket.on('error',reject);socket.on('end',()=>{if(!reply.includes('\0'))reject(new Error('Incomplete scan response.'));});
 });
}
const server=createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'||req.url!=='/scan'){res.writeHead(404).end('{}');return;}
 const supplied=createHash('sha256').update(req.headers.authorization??'').digest();
 if(!timingSafeEqual(supplied,tokenHash)){res.writeHead(401).end('{}');return;}
 let size=0;const chunks:Buffer[]=[];
 try{
  for await(const chunk of req){size+=chunk.length;if(size>104857600){res.writeHead(413).end('{}');return;}chunks.push(chunk);}
  if(!size){res.writeHead(400).end('{}');return;}
  res.writeHead(200).end(JSON.stringify({clean:await scan(Buffer.concat(chunks))}));
 }catch{res.writeHead(503).end(JSON.stringify({error:'Scanning unavailable.'}));}
});
server.requestTimeout=90000;server.headersTimeout=10000;
server.listen(Number(process.env.SCAN_PORT)||4100,'0.0.0.0');
