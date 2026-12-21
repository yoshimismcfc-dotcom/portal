/** Collect a complete feed before publishing it. A broken cursor must never replace the last good feed. */
export async function collectInstagramPages(fetchPage, maxPages=200) {
  const posts=[], seen=new Set();
  let cursor='';
  for(let page=0;page<maxPages;page++){
    const data=await fetchPage(cursor);
    if(!Array.isArray(data?.data))throw Error('Invalid Instagram page');
    posts.push(...data.data);
    if(!data.paging?.next)return posts;
    const next=data.paging?.cursors?.after;
    if(typeof next!=='string'||!next||seen.has(next))throw Error('Invalid Instagram cursor');
    seen.add(next);cursor=next;
  }
  throw Error('Instagram pagination limit reached');
}
