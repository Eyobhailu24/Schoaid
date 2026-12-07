import { revalidateTag } from 'next/cache';
import type { NextRequest } from 'next/server';
async function forward(request:NextRequest,{params}:{params:Promise<{path:string[]}>}){
 const {path}=await params;
 const backend=(process.env.BACKEND_URL||'http://localhost:4000').replace(/\/$/,'');
 const target=backend+'/api/v1/'+path.map(encodeURIComponent).join('/')+request.nextUrl.search;
 const headers=new Headers(request.headers);
 for(const key of ['host','connection','content-length','accept-encoding'])headers.delete(key);
 const response=await fetch(target,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:await request.arrayBuffer(),
  cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(30000)});
 if(response.ok&&!['GET','HEAD','OPTIONS'].includes(request.method))revalidateTag('catalog',{expire:0});
 const outgoing=new Headers(response.headers);outgoing.delete('content-encoding');outgoing.delete('content-length');
 return new Response(response.body,{status:response.status,headers:outgoing});
}
export { forward as GET,forward as POST,forward as PUT,forward as PATCH,forward as DELETE,forward as OPTIONS };
