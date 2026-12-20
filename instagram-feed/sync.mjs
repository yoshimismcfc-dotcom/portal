import {readFile,writeFile,rename} from 'node:fs/promises';
const token=process.env.INSTAGRAM_ACCESS_TOKEN;
if(!token){console.error('Instagram token is not configured.');process.exit(1)}
async function get(path,fields){
 const url=new URL('https://graph.instagram.com/'+path);
 url.searchParams.set('fields',fields);
 const response=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Instagram API request failed ('+response.status+')');
 return response.json();
}
try{
 const me=await get('me','user_id,username');
 if(me.username?.toLowerCase()!=='yoshimi.smc.fc')throw Error('Unexpected Instagram account');
 const fields='id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}';
 const previous=JSON.parse(await readFile('instagram-feed/posts.json','utf8'));
 const byCode=new Map(previous.map(p=>[p.permalink.split('/').filter(Boolean).at(-1),p]));
 const posts=[];let after='';
 for(let page=0;page<200;page++){
  const path='me/media?limit=50'+(after?'&after='+encodeURIComponent(after):'');
  const url=new URL('https://graph.instagram.com/'+path);url.searchParams.set('fields',fields);
  const res=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error('Instagram media request failed ('+res.status+')');
  const data=await res.json();
  for(const p of data.data||[]){
   if(!p.permalink||!p.timestamp)continue;
   const child=p.children?.data?.[0];
   const image=p.thumbnail_url|| (p.media_type==='IMAGE'?p.media_url:null)||child?.thumbnail_url||(child?.media_type==='IMAGE'?child.media_url:null);
   const known=byCode.get(p.permalink.split('/').filter(Boolean).at(-1));
   posts.push({id:p.id,permalink:p.permalink,timestamp:p.timestamp,title:known?.title||(p.caption||'').split(/\n/)[0].slice(0,140),image:known?.article?known.image:(image||null),...(known?.article?{article:known.article}:{})});
  }
  after=data.paging?.cursors?.after||'';
  if(!data.paging?.next||!after)break;
 }
 if(!posts.length)throw Error('No posts returned; keeping existing feed');
 const unique=[...new Map(posts.map(p=>[p.id,p])).values()].sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp));
 await writeFile('instagram-feed/posts.json.tmp',JSON.stringify(unique,null,2)+'\n');
 await rename('instagram-feed/posts.json.tmp','instagram-feed/posts.json');
 console.log('Feed updated: '+unique.length+' posts');
}catch(e){console.error(e.message==='Unexpected Instagram account'?e.message:'Sync failed; existing feed retained. Check token and API permissions.');process.exit(1)}
