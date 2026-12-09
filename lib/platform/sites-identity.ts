/**
 * ChatGPT Sites puts a gateway in front of the worker that signs players in and
 * writes `oai-authenticated-*` headers. Without that gateway anyone can send
 * those headers, so they must be removed before the app reads them, and the
 * gateway's own sign-in paths do not exist.
 */
export const SITES_AUTH_PATHS=new Set(['/signin-with-chatgpt','/signout-with-chatgpt','/callback']);
export function withoutSitesIdentity(request:Request):Request|Response{
 const url=new URL(request.url);
 if(SITES_AUTH_PATHS.has(url.pathname))return new Response(null,{status:302,headers:{Location:'/','Cache-Control':'no-store'}});
 const names=[...request.headers.keys()].filter(name=>name.toLowerCase().startsWith('oai-authenticated-'));
 if(!names.length)return request;
 const headers=new Headers(request.headers);
 for(const name of names)headers.delete(name);
 return new Request(request,{headers});
}
