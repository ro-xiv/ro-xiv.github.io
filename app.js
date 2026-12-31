const SUBMIT_API='https://roxiv-submissions.zetazeta176.chatgpt.site/api',MODERATED=false;
// Local papers retain their mathematical markup. Publication metadata is always plain text.
const localPapers = window.preprints.slice();
let papers = localPapers.slice();
const archiveSubjects = new Map([
 ['Partial differential equations','偏微分方程'], ['Fluid dynamics','流体力学'],
 ['Analysis','分析学'], ['Geometry and topology','几何与拓扑'],
 ['Algebra and number theory','代数与数论'], ['Probability and statistics','概率与统计'],
 ['Applied mathematics','应用数学'], ['Other','其他']
]);
function catalogText(value,max){
 if(typeof value!=='string')return '';
 return Array.from(value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/gu,'').trim()).slice(0,max).join('');
}
function catalogEntry(raw){
 if(!raw || typeof raw.id!=='string' || !/^\d{4}\.\d{4,10}$/.test(raw.id))return;
 if(typeof raw.posted!=='string'||!/^\d{4}-\d\d-\d\d$/.test(raw.posted)||!Number.isFinite(Date.parse(raw.posted)))return;
 const pages=Number(raw.pages);
 if(!Number.isInteger(pages)||pages<1||pages>150)return;
 const {id,posted}=raw;
 const line=(x,n)=>catalogText(x,n).replace(/\s+/g,' ');
 const title=line(raw.title,300),author=line(raw.authors,300),body=catalogText(raw.abstract,4000);
 if(!title||!author||!body)return;
 const subject=line(raw.subject,120)||'Other';
 const keys=[...new Set(line(raw.keywords,300).split(/[,，;；]/).map(s=>s.trim()).filter(Boolean))].slice(0,30);
 const summary=body.replace(/\s+/g,' '),cut=Array.from(summary);
 const excerpt=cut.length<230?summary:cut.slice(0,226).join('').replace(/\s+\S{0,15}$/,'')+'…';
 return {community:true,id,version:1,posted,pages,title,zhTitle:title,author,
   file:SUBMIT_API+'/papers/'+id,citeKey:'RoXiv'+id.replace('.',''),
   topics:[[subject,archiveSubjects.get(subject)||subject]],keywords:keys.map(k=>[k,k]),
   summary:[excerpt,excerpt],abstract:[body,body],abstractEnd:[],msc:[],contents:[]};
}
let catalogState='loading',catalogFetch=null,partialCatalog=false;
function loadPapers(){
 if(catalogFetch)return catalogFetch;
 catalogState='loading';
 const ctl=new AbortController();
 const timeout=setTimeout(()=>ctl.abort(),40000);
 catalogFetch=(async()=>{
   try{
     const response=await fetch(SUBMIT_API+'/papers',{cache:'no-store',credentials:'omit',signal:ctl.signal});
     if(!response.ok)throw Error();
     const payload=await response.json();
     if(!Array.isArray(payload?.papers))throw Error();
     const archive=new Map(localPapers.map(p=>[p.id,p]));
     partialCatalog=false;
     for(const raw of payload.papers){
       const p=catalogEntry(raw);
       if(!p){partialCatalog=true;continue}
       if(!archive.has(p.id))archive.set(p.id,p);
     }
     papers=[...archive.values()];
     catalogState='ready';
   }catch{catalogState='offline'}
   finally{clearTimeout(timeout)}
 })().then(()=>{
   catalogFetch=null;
   if(view==='archive'||view==='saved'){renderFilters();results()}
   else if(view==='lookup')route(false);
 });
 if(view==='archive'||view==='saved'){results()}
 else if(view==='lookup')paperLookup();
 return catalogFetch;
}
function paperLookup(){
 const loading=catalogState==='loading',error=catalogState==='offline'||partialCatalog;
 const title=loading?l('Loading preprint…','正在加载论文…'):error?l('Could not load this preprint','论文暂时无法加载'):l('This preprint is unavailable','这篇论文当前未公开');
 const hint=error?l('Check your connection and try again.','请检查网络连接后重试。'):l('Check the paper ID. Only published papers appear in the archive.','请核对论文编号。论文库仅展示已公开的论文。');
 $('#main').innerHTML=`<section class="wrap subpage"><a class="back" href="#/">${ic('left',16)}${l('All papers','全部论文')}</a><div role="status" class="empty">${ic('book',28)}<h2>${title}</h2>${loading?'':`<p>${hint}</p><button data-action="retryCatalog" class="button">${l('Try again','重试')}</button>`}</div></section>`;
}
function catalogNote(){
 if(catalogState==='loading')return '';
 if(catalogState==='ready'&&!partialCatalog)return '';
 return `<div class="catalog-note" role="status"><span>${l('Some published papers could not be loaded.','部分已公开的论文暂时无法加载。')}</span><button data-action="retryCatalog">${l('Try again','重试')}</button></div>`;
}
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=value=>String(value).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 submitPaper:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
 search:'<circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5.2 5.2"/>',
 bookmark:'<path d="M6.5 3.2h11A1.5 1.5 0 0 1 19 4.7v16.1L12 16l-7 4.8V4.7a1.5 1.5 0 0 1 1.5-1.5Z"/>',
 globe:'<circle cx="12" cy="12" r="9.3"/><ellipse cx="12" cy="12" rx="4.2" ry="9.3"/><path d="M3 12h18"/>',
 moon:'<path d="M20.7 14.6a8.9 8.9 0 0 1-11.3-11.3 9 9 0 1 0 11.3 11.3Z"/>',
 sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 1v2.6M12 20.4V23M1 12h2.6m16.8 0H23M4.2 4.2 6 6m12 12 1.8 1.8m0-15.6L18 6M6 18l-1.8 1.8"/>',
 down:'<path d="m6.8 9.5 5.2 5.2 5.2-5.2"/>',
 left:'<path d="m14.7 6-6 6 6 6"/>',right:'<path d="m9.3 6 6 6-6 6"/>',
 sliders:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
 sort:'<path d="M3 6h18M3 12h12m-12 6h6"/>',
 pdf:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8.2 12h7.6M8.2 16h6"/>',
 code:'<path d="m6.5 6.5-5 5.5 5 5.5m11-11 5 5.5-5 5.5M14 4l-4 16"/>',
 cite:'<path d="M10 6H3v7h4c0 2.5-1 4-3 5l1 1.5c3-1 5-3.4 5-7V6Zm11 0h-7v7h4c0 2.5-1 4-3 5l1 1.5c3-1 5-3.4 5-7V6Z" fill="currentColor" stroke="none"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m4.5 12.5 5 5 10-11"/>',
 link:'<path d="M10.5 13.5a4.5 4.5 0 0 0 6.4 0l3.3-3.3a4.5 4.5 0 0 0-6.4-6.4l-2.6 2.6M13.5 10.5a4.5 4.5 0 0 0-6.4 0l-3.3 3.3a4.5 4.5 0 0 0 6.4 6.4l2.6-2.6"/>',
 download:'<path d="M12 2v13m-5-5 5 5 5-5M4 16v4h16v-4"/>',book:'<path d="M12 6c-4-3-8-2-10-2v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-2 0-6-1-10 2Zm0 0v14"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',fit:'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/>'
};
const ic=(n,s=18)=>`<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${icons[n]}</svg>`;
const label=s=>`aria-label="${esc(s)}" title="${esc(s)}"`;
function read(key,initial){try{return localStorage.getItem('roxiv.'+key)||initial}catch{return initial}}
function write(key,val){try{localStorage.setItem('roxiv.'+key,val);return true}catch{return false}}
let zh=read('language','en')==='zh';
let saved=new Set(); try{saved=new Set(JSON.parse(read('saved','[]')))}catch{}
const l=(en,cn)=>zh?cn:en, loc=a=>a[zh?1:0];
let query='',sortMode='new',topic='',year='',filterOpen=false,previous='/',view='archive',toastTimer,citing=null;
const doc=document.documentElement;
function date(p){return new Intl.DateTimeFormat(l('en-GB','zh-CN'),{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(p.posted+'T00:00:00Z'))}
const idLabel=p=>'RoXiv:'+p.id, paperRoute=p=>'#/abs/'+p.id, readerRoute=(p,page=1)=>'#/pdf/'+p.id+'/'+page;
const theme=()=>doc.dataset.theme==='dark';
function toast(s){
 clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('show');
 toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2450)
}
function shell(){
 doc.lang=l('en','zh-CN');
 $('.skip').textContent=l('Skip to content','跳至正文');
 const nav=[['archive','/',l('Archive','论文库')],['saved','/saved',l('Saved','收藏')],['about','/about',l('About','关于')]];
 $('#nav').innerHTML=nav.map(([x,h,t])=>`<a href="#${h}" ${view===x||x==='archive'&&view==='paper'?'aria-current="page"':''}>${t}</a>`).join('')+
   `<a class="nav-submit" href="#/submit" ${view==='submit'?'aria-current="page"':''}>${ic('submitPaper',16)}${l('Submit paper','投稿')}</a>`;
 $('#tools').innerHTML=`<button class="language" data-action="language" ${label(l('切换至中文','Switch to English'))}>${ic('globe',18)}${l('中文','EN')}</button><button data-action="theme" class="iconbtn" ${label(theme()?l('Light mode','浅色模式'):l('Dark mode','深色模式'))}>${ic(theme()?'sun':'moon',20)}</button>`;
 $('#footer').innerHTML=`<div class="wrap foot-inner"><span>RoXiv · ${l('Mathematical preprints','数学预印本')}</span><nav class="foot-links"><a href="#/about">${l('About RoXiv','关于 RoXiv')}</a><a href="#/status">${l('Submission status','投稿进度')}</a><a href="#/manage">${l('Editor access','编辑入口')}</a></nav></div>`;
}
const titleFor=p=>zh?p.zhTitle:p.title;
function saveLabel(p){return saved.has(p.id)?l('Remove from saved','取消收藏'):l('Save paper','收藏论文')}
function saveBtn(p){return `<button class="iconbtn save" data-action="save" aria-pressed="${saved.has(p.id)}" ${label(saveLabel(p))}>${ic('bookmark',23)}</button>`}
function meta(p){return `<div class="meta"><a class="identifier" href="${paperRoute(p)}">${idLabel(p)}<span>v${p.version}</span></a><i></i><time datetime="${p.posted}">${date(p)}</time><i></i><span>${p.pages}${l(' pages',' 页')}</span></div>`}
function downloadURL(p){return esc(p.file+'.pdf'+(p.community?'?download=1':''))}
function actions(p,detail=false){return `<div class="actions">
 <a href="${readerRoute(p)}" class="button primary">${ic('pdf',17)}${l('Read PDF','阅读 PDF')}</a>
 ${p.community?'':`<a class="button" href="${p.file}.tex" download ${label(l('Download LaTeX source','下载 LaTeX 源码'))}>${ic('code')}LaTeX</a>`}
 <button class="button" data-action="cite">${ic('cite',20)}${l('Cite','引用')}</button>
 ${detail||p.community?`<a class="button" href="${downloadURL(p)}" download rel="noopener">${ic('download')}${l('Download PDF','下载 PDF')}</a>`:''}
 </div>`}
function cover(p){
 const art=p.community?`<span class="edition" aria-hidden="true">
 <span class="edition-brand"><img src="assets/mark.svg" alt="">RoXiv</span>
 <span class="edition-topic">${esc(loc(p.topics[0]))}</span><span class="edition-title" dir="auto">${esc(p.title)}</span>
 <span class="edition-author" dir="auto">${esc(p.author)}</span><span class="edition-n">${p.id} · v${p.version}</span></span>`:
 `<img src="${p.cover}" alt="${l('First page of the preprint','预印本首页')}" width="489" height="691">`;
 return `<a class="cover ${p.community?'edition-cover':''}" href="${readerRoute(p)}" ${label(l('Read PDF','阅读 PDF'))}>${art}</a>`;
}
function card(p){return `<article class="record" data-id="${p.id}">
 ${cover(p)}
 <div class="record-body">
 ${saveBtn(p)}${meta(p)}
 <h3 dir="auto"><a href="${paperRoute(p)}">${esc(titleFor(p))}</a></h3>
 ${zh&&!p.community?`<p class="origtitle" lang="en">${esc(p.title)}</p>`:''}
 <p class="record-author" dir="auto">${esc(p.author)}</p>
 <p class="summary" dir="auto">${esc(loc(p.summary))} <a class="more" href="${paperRoute(p)}">${l("Full abstract","完整摘要")}</a></p>
 ${actions(p)}</div></article>`}
function archive(){
 const isSaved=view==='saved';
 const placeholder=l('Search by title, author or keyword','搜索标题、作者或关键词');
 $('#main').innerHTML=`<div class="mast ${isSaved?'smallmast':''}"><div class="wrap mast-inner">
  <div class="art" aria-hidden="true"></div>
  <div class="intro">
  <div class="eyebrow">${isSaved?l('Reading list','阅读清单'):l('Open preprint archive','开放预印本库')}</div>
  <h1>${isSaved?l('Saved papers','收藏论文'):l('Mathematics','数学预印本')}</h1>
  <p>${isSaved?l('Bookmarks are stored in this browser.','收藏仅保存在当前浏览器。'):l('Find a preprint or share your own research.','查阅数学论文，分享你的研究。')}</p>
  <div class="searchbox" role="search">${ic('search',21)}<input type="search" autocomplete="off" spellcheck="false" id="query" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(query)}"><button data-action="clear" class="iconbtn" ${label(l('Clear search','清空搜索'))} hidden>${ic('close',18)}</button><kbd>/</kbd></div>
  </div></div></div>
  <section class="wrap library" aria-labelledby="paperHeading">
   <div class="librarybar">
    <h2 id="paperHeading">${l('Papers','论文')} <span class="count" id="count"></span></h2>
    <div class="controls">
     <button data-action="filter" class="filterBtn" aria-label="${l('Filters','筛选')}" aria-controls="filters" aria-expanded="${filterOpen}">${ic('sliders')}<span>${l('Filters','筛选')}</span><b id="filterCount"></b></button>
     <span class="divider"></span>
     <div class="sort-wrap">
      <button data-action="sort" aria-expanded="false" aria-controls="sortMenu">${ic('sort',18)}<span id="sortText"></span>${ic('down',16)}</button>
      <div class="pop" id="sortMenu" hidden></div>
     </div></div>
   </div>
   <div class="filters" id="filters" ${filterOpen?'':'hidden'}></div>
   <div id="catalogInfo"></div><div id="results" aria-live="polite"></div>
  </section>`;
 $('#query').addEventListener('input',e=>{query=e.target.value;results()});
 renderFilters();results()
}
function renderFilters(){
 const allYears=[...new Set(papers.map(p=>p.posted.slice(0,4)))].sort().reverse();
 const topics=new Map(papers.flatMap(p=>p.topics.map(t=>[t[0],loc(t)])));
 const buttons=(mode,v,options)=>options.map(([key,txt])=>`<button data-action="${mode}" data-opt="${esc(key)}" aria-pressed="${key===v}">${esc(txt)}</button>`).join('');
 $('#filters').innerHTML=`<div><strong>${l('Topic','主题')}</strong>${buttons('topic',topic,[['',l('All','全部')],...topics])}</div><div><strong>${l('Year','年份')}</strong>${buttons('year',year,[['',l('All','全部')],...allYears.map(y=>[y,y])])}</div>`;
 const n=Number(!!topic)+Number(!!year);
 $('#filterCount').textContent=n?n:'';
 const choices={new:l('Newest first','最新优先'),old:l('Oldest first','最早优先'),title:l('Title A–Z','按标题')};
 $('#sortText').textContent=choices[sortMode];
 $('#sortMenu').innerHTML=Object.entries(choices).map(([k,name])=>`<button data-action="sortby" data-opt="${k}" aria-pressed="${k===sortMode}">${name}${k===sortMode?ic('check',16):''}</button>`).join('');
}
function results(){
 const q=query.toLowerCase().trim().split(/\s+/).filter(Boolean),isSaved=view==='saved';
 const matches=papers.filter(p=>{
 if(isSaved&&!saved.has(p.id)||year&&!p.posted.startsWith(year)||topic&&!p.topics.some(a=>a[0]===topic))return false;
 const hay=[p.title,p.zhTitle,p.author,p.posted,idLabel(p),'v'+p.version,...p.msc,...p.topics.flat(),...p.keywords.flat(),...p.summary,...p.abstract,...p.abstractEnd,...p.contents.flat()].join(' ').replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').toLowerCase();
 return q.every(w=>hay.includes(w))}).sort((a,b)=>sortMode==='title'?a.title.localeCompare(b.title):sortMode==='new'?(b.posted.localeCompare(a.posted)||b.id.localeCompare(a.id)):(a.posted.localeCompare(b.posted)||a.id.localeCompare(b.id)));
 const noSaved=isSaved&&!saved.size;
 $('#count').textContent=matches.length;
 $('#catalogInfo').innerHTML=catalogNote();
 const waiting=catalogState==='loading'&&!noSaved;
 const failed=catalogState==='offline'&&!noSaved;
 $('#results').innerHTML=matches.length?matches.map(card).join(''):waiting?`<div class="empty"><p>${l('Checking the archive…','正在查询论文库…')}</p></div>`:failed&&!query&&!year&&!topic?'':`<div class="empty">${ic(noSaved?'bookmark':'search',30)}<h3>${noSaved?l("No saved papers yet","还没有收藏论文"):l("No papers found","未找到匹配论文")}</h3><p>${noSaved?l("Select the bookmark on a paper to keep it here.","点击论文旁的书签，即可将其保存在这里。"):l("Try a different title, keyword, or archive ID.","请尝试其他标题、关键词或论文编号。")}</p>${noSaved?`<a href="#/" class="button">${l('Browse the archive','浏览论文库')}</a>`:`<button class="button" data-action="reset">${l('Clear search and filters','清空搜索与筛选')}</button>`}</div>`;
 $('[data-action=clear]').hidden=!query;$('.searchbox kbd').hidden=!!query;
}
function detail(p){
 const back=previous==='/saved';
 const body=p.community?`<p class="submitted-abstract" dir="auto">${esc(loc(p.abstract))}</p>`:
   `<p>${loc(p.abstract)}</p><p>${loc(p.abstractEnd)}</p>`;
 const keywords=p.keywords.map(k=>`<a href="#/?q=${encodeURIComponent(loc(k))}">${esc(loc(k))}</a>`).join('');
 const aside=p.community?`<aside class="paper-aside new-paper-aside">${cover(p)}
 <span>${esc(loc(p.topics[0]))}</span></aside>`:
   `<aside class="paper-aside"><h2>${l("In this paper","论文目录")}</h2>${outline(p)}</aside>`;
 $('#main').innerHTML=`<section class="wrap subpage paper" data-id="${p.id}">
 <a class="back" href="#${back?'/saved':'/'}">${ic('left',16)}${back?l('Saved papers','收藏论文'):l('All papers','全部论文')}</a>
 <div class="detailgrid"><div class="detailbody">
 ${saveBtn(p)}${meta(p)}
 <h1 dir="auto">${esc(titleFor(p))}</h1>${zh&&!p.community?`<p class="origtitle" lang="en">${esc(p.title)}</p>`:''}
 <p class="by">${p.community?`<bdi>${esc(p.author)}</bdi>`:`<a href="#/about">${esc(p.author)}</a>`}</p>
 ${actions(p,true)}
 <h2>${l('Abstract','摘要')}</h2>
 <div class="abstract">${body}</div>
 ${keywords?`<div class="tags">${keywords}</div>`:''}
 <dl>${p.msc.length?`<dt>MSC 2020</dt><dd>${p.msc.join(' · ')}</dd>`:`<dt>${l('Subject','学科')}</dt><dd>${esc(loc(p.topics[0]))}</dd>`}
 <dt>${l("Version","版本")}</dt><dd>v${p.version} · ${date(p)} · ${l("Preprint","预印本")}</dd></dl>
 </div>${aside}</div></section>`
}
function outline(p){return `<nav class="outline" aria-label="${l('Table of contents','目录')}">${p.contents.map(([n,en,cn])=>`<a href="${readerRoute(p,n)}"><span>${l(en,cn)}</span><span>${n}</span></a>`).join('')}</nav>`}
function about(){
 $('#main').innerHTML=`<section class="wrap subpage about"><div class="abouthead"><div class="eyebrow">${l('About the archive','关于论文库')}</div><h1>RoXiv</h1><div class="art" aria-hidden="true"></div></div>
 <div class="about-text">
 <h2>${l('Mathematical preprints','数学预印本')}</h2>
 <p>${l('RoXiv is an independent archive for mathematical preprints. Readers can search by author, title, subject or keyword, read papers online, and export citations. Each RoXiv number identifies one paper in this archive. RoXiv is independent of arXiv.','RoXiv 是独立的数学预印本库。你可以按作者、标题、学科或关键词查找论文，在线阅读并导出引用。RoXiv 编号仅用于本站，本站与 arXiv 无隶属关系。')}</p>
 <p>${l('The authors retain their rights to their work. Posting a preprint does not imply peer review or endorsement by RoXiv.','作者保留作品权利。收录预印本不代表论文通过同行评审，也不代表 RoXiv 认可文中结论。')}</p>
 <h2>${l('Submitting a paper','提交论文')}</h2>
 <p>${l('Submit a PDF with the permission of all authors. RoXiv adds a watermark to each page of the archive copy.','请在取得所有作者同意后提交 PDF。RoXiv 会为站内副本的每一页添加水印。')}
 ${MODERATED?l('Papers appear in the archive after approval.','稿件通过审核后会在论文库中公开。'):l('Successful submissions are immediately public. Editors can remove papers from the archive.','投稿成功后论文将立即公开，编辑可将论文下架。')}</p>
 <div class="actions"><a class="button primary" href="#/submit">${ic('submitPaper')}${l('Submit paper','投稿')}</a><a class="button" href="#/status">${l('Submission status','投稿进度')}</a></div>
 <h2>Rowan Elwick</h2>
 <p>${l('The archive began with a paper by Rowan Elwick, a pen name for work on partial differential equations and fluid dynamics. The Couette flow manuscript describes the role of AI in its development on page 25.','本站最初收录的是署名 Rowan Elwick 的论文。这个笔名用于偏微分方程和流体力学领域的数学研究。Couette 流论文第 25 页说明了 AI 在推导、核验和写作中的作用。')}</p>
 <a class="button" href="#/abs/2612.0001">${ic('book')}RoXiv:2612.0001</a>
 </div></section>`;
}

function bibLiteral(s){
 const special={'\\':'\\textbackslash{}','^':'\\textasciicircum{}','~':'\\textasciitilde{}','<':'\\textless{}','>':'\\textgreater{}'};
 return s.replace(/[\\{}$&%#_^~<>]/g,c=>special[c]||'\\'+c);
}
function citation(p,format){
 if(format==='text')return `${p.author}. “${p.title}.” RoXiv, ${p.id}v${p.version}, ${p.posted}. Preprint.`;
 const authors=p.community?p.author.split(/[,，;；]/).map(x=>bibLiteral(x.trim())).filter(Boolean).join(' and '):'Elwick, Rowan';
 const title=p.community?'{'+bibLiteral(p.title)+'}':'The sharp vorticity threshold for inviscid damping near planar {Couette} flow';
 return `@misc{${p.citeKey},
  author = {${authors}},
  title  = {${title}},
  year   = {${p.posted.slice(0,4)}},
  note   = {Preprint, RoXiv:${p.id}v${p.version}},
  url    = {https://ro-xiv.github.io/${paperRoute(p)}}
}`
}
function showCite(p,format='bib'){
 citing=p;
 const dlg=$('#cite');
 dlg.innerHTML=`<div class="dialogbar"><h2 id="citeTitle">${l('Cite this paper','引用论文')}</h2><button class="iconbtn" data-action="dismiss" ${label(l('Close','关闭'))}>${ic('close',22)}</button></div>
 <div class="switcher"><button data-action="citeformat" data-opt="bib" aria-pressed="${format==='bib'}">BibTeX</button><button data-action="citeformat" data-opt="text" aria-pressed="${format==='text'}">${l('Plain text','纯文本')}</button></div>
 <pre tabindex="0" id="citeText">${esc(citation(p,format))}</pre>
 <div class="dialogactions"><button class="button" data-action="bibfile">${ic('download')}${l('Save .bib','下载 .bib')}</button><button data-action="copy" class="button primary">${ic('copy',16)}${l('Copy','复制')}</button></div>`;
 dlg.setAttribute('aria-labelledby','citeTitle');if(!dlg.open)dlg.showModal()
}
async function copyCite(){
 let ok=false;try{await navigator.clipboard.writeText($('#citeText').textContent);ok=true}catch{
 const range=document.createRange();range.selectNodeContents($('#citeText'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
 try{ok=document.execCommand('copy')}catch{}if(ok)sel.removeAllRanges()
 }
 const btn=$('[data-action=copy]');
 btn.innerHTML=ok?ic('check')+l('Copied','已复制'):l('Press Ctrl/Cmd + C','按 Ctrl/Cmd + C');
 setTimeout(()=>btn.innerHTML=ic('copy',16)+l('Copy','复制'),2200)
}
function closeSort(){if($('#sortMenu')){$('#sortMenu').hidden=true;$('[data-action=sort]').setAttribute('aria-expanded','false')}}
function reset(){query='';topic='';year='';filterOpen=false}
document.addEventListener('click',e=>{
 if(!e.target.closest('.sort-wrap'))closeSort();
 if(e.target===$('#cite')){const r=$('#cite').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#cite').close()}
 const nav=e.target.closest('#nav a,.brand');
 if(nav){reset();previous='/';if(location.hash===nav.hash){e.preventDefault();if(!['submit','status','manage'].includes(view))route();if(view==='archive')loadPapers();window.scrollTo(0,0)}}
 const btn=e.target.closest('[data-action]');if(!btn)return;
 const action=btn.dataset.action, key=btn.dataset.opt;
 const p=papers.find(p=>p.id===btn.closest('[data-id]')?.dataset.id);
 switch(action){
 case 'retryCatalog':loadPapers();break;
 case 'theme':doc.dataset.theme=theme()?'light':'dark';write('theme',doc.dataset.theme);shell();break;
 case 'language':zh=!zh;write('language',l('en','zh'));route(false);break;
 case 'save':{
 const has=saved.has(p.id);if(has)saved.delete(p.id);else saved.add(p.id);
 const durable=write('saved',JSON.stringify([...saved]));
 btn.setAttribute('aria-pressed',String(!has));btn.title=saveLabel(p);btn.setAttribute('aria-label',saveLabel(p));
 toast(has?l("Removed from saved","已取消收藏"):durable?l("Saved to this browser","已收藏在本浏览器"):l("Saved for this session","已收藏到当前会话"));
 if(view==='saved')results();break;}
 case 'cite':showCite(p);break;
 case 'dismiss':$('#cite').close();break;
 case 'citeformat':showCite(citing,key);$('[data-action=citeformat][data-opt='+key+']').focus();break;
 case 'copy':copyCite();break;
 case 'bibfile':{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([citation(citing,'bib')+'\n'],{type:'application/x-bibtex'}));a.download=citing.citeKey+'.bib';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break}
 case 'clear':query='';$('#query').value='';results();$('#query').focus();break;
 case 'reset':reset();archive();$('#query').focus();break;
 case 'filter':filterOpen=!filterOpen;$('#filters').hidden=!filterOpen;btn.setAttribute('aria-expanded',String(filterOpen));break;
 case 'topic':case 'year': if(action==='topic')topic=key;else year=key;renderFilters();results();$('[data-action='+action+'][aria-pressed=true]').focus();break;
 case 'sort':$('#sortMenu').hidden=!$('#sortMenu').hidden;btn.setAttribute('aria-expanded',String(!$('#sortMenu').hidden));break;
 case 'sortby':sortMode=key;closeSort();renderFilters();results();$('[data-action=sort]').focus();break;
 }
});
document.addEventListener('keydown',e=>{
 if($('#cite').open)return;
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&$('#query')&&e.target.tagName!=='INPUT'){e.preventDefault();$('#query').focus()}
 if(e.key==='Escape'){closeSort();if(e.target===$('#query')&&!query)$('#query').blur()}
});
let reader;
function route(scroll=true){
 if(location.hash==='#main')history.replaceState(null,'','#/');
 const [path,qs]=(location.hash.slice(1)||'/').split('?'),[,section,id,page]=path.split('/');
 const p=papers.find(x=>x.id===id);
 if(reader&&section==='pdf'&&p===reader.p){reader.go(+page||1,false);return}
 if(reader){reader.stop();reader=null}
 if($('#cite').open)$('#cite').close();
 const leavingForm=scroll&&['submit','status','manage'].includes(view);
 const needsEntry=section==='abs'||section==='pdf';
 const names={about:l('About','关于'),saved:l('Saved papers','收藏论文'),submit:l('Submit paper','投稿'),status:l('Submission status','投稿进度'),manage:l('Editor access','编辑入口'),lookup:l('Preprint','预印本')};
 view=['about','saved','submit','status','manage'].includes(section)?section:needsEntry?(!p?'lookup':section==='pdf'?'reader':'paper'):'archive';
 document.body.classList.toggle('reading',view==='reader');
 document.title=(view==='reader'||view==='paper'?titleFor(p)+' · RoXiv':names[view]?names[view]+' · RoXiv':l('RoXiv — Mathematical preprints','RoXiv — 数学预印本'));
 shell();
 if(scroll)window.scrollTo({top:0,behavior:'instant'});
 if(view==='about')about();
 else if(view==='submit')renderSubmit();
 else if(view==='status')renderStatus();
 else if(view==='manage')renderManage();
 else if(view==='lookup'){
   if(scroll&&catalogState!=='loading')loadPapers();
   else paperLookup();
 }
 else if(view==='paper')detail(p);
 else if(view==='reader')reader=startReader(p,+page||1);
 else{
   previous=view==='saved'?'/saved':'/';
   if(qs){reset();query=new URLSearchParams(qs).get('q')||''}
   else if(leavingForm)reset();
   archive();
   if(leavingForm)loadPapers()
 }
}
$('.skip').addEventListener('click',e=>{e.preventDefault();$('#main').focus()});
window.addEventListener('hashchange',()=>route());
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(view==='archive'||view==='saved'))loadPapers()});
function startReader(p,initial){
 let current=0,book=null,dead=false,scale=1,job=null,stamp=0,resizeTimer;
 const pageURL=n=>readerRoute(p,n);
 $('#main').innerHTML=`<section class="viewer">
 <header class="readhead"><a class="back" href="${paperRoute(p)}">${ic('left')}<span>${idLabel(p)}</span></a><div class="reader-title" dir="auto">${esc(p.title)}</div><a href="${downloadURL(p)}" download rel="noopener" class="button primary" ${label(l('Download PDF','下载 PDF'))}>${ic('download')}<span>${l('Download PDF','下载 PDF')}</span></a></header>
 <div class="readtools">${p.contents.length?'':'<span class="no-outline" aria-hidden="true"></span>'}<button class="iconbtn" id="toggleOutline" ${p.contents.length?'':'hidden disabled'} aria-expanded="false" ${label(l('Contents','目录'))}>${ic('list',20)}</button><div class="pagenav">
 <button class="iconbtn" id="prev" ${label(l('Previous page','上一页'))}>${ic('left')}</button>
 <input type="number" min="1" max="${p.pages}" aria-label="${l('Page','页码')}" id="currentPage" inputmode="numeric"> / ${p.pages}
 <button class="iconbtn" id="next" ${label(l('Next page','下一页'))}>${ic('right')}</button></div>
 <div class="zoom"><button class="iconbtn" id="minus" ${label(l('Zoom out','缩小'))}>${ic('minus')}</button><button id="resetZoom" ${label(l('Fit width','适应宽度'))}>100%</button><button class="iconbtn" id="plus" ${label(l('Zoom in','放大'))}>${ic('plus')}</button></div></div>
 <div class="stage"><aside id="drawer" hidden>${outline(p)}</aside><div id="sheetBox" tabindex="0"><div id="sheet"></div><p id="message" role="status">${l('Loading PDF…','正在载入 PDF…')}</p></div></div></section>`;
 const box=$('#sheetBox'),sheet=$('#sheet'),msg=$('#message');
 function toggle(show){$('#drawer').hidden=!show;$('#toggleOutline').setAttribute('aria-expanded',String(show));clearTimeout(resizeTimer);resizeTimer=setTimeout(render,80)}
 $('#toggleOutline').onclick=()=>toggle($('#drawer').hidden);
 $('#drawer').onclick=e=>{if(e.target.closest('a')&&window.innerWidth<900)toggle(false)};
 const input=$('#currentPage');
 input.onchange=()=>go(+input.value||current);input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
 $('#prev').onclick=()=>go(current-1);$('#next').onclick=()=>go(current+1);
 function setZoom(s){scale=Math.max(.6,Math.min(3,s));$('#resetZoom').textContent=Math.round(100*scale)+'%';$('#plus').disabled=scale>=3;$('#minus').disabled=scale<=.6;render()}
 $('#plus').onclick=()=>setZoom(scale+.2);$('#minus').onclick=()=>setZoom(scale-.2);$('#resetZoom').onclick=()=>setZoom(1);
 function go(n,update=true){
 n=Number.isFinite(n)?Math.max(1,Math.min(p.pages,Math.floor(n))):1;
 input.value=n;
 if(update)history.replaceState(null,'',pageURL(n));
 if(n===current)return;
 current=n;$('#prev').disabled=n<=1;$('#next').disabled=n>=p.pages;
 $$('#drawer a').forEach(a=>a.classList.toggle('selected',a.hash===pageURL(n)));
 box.scrollTop=0;box.scrollLeft=0;render();
 }
 function onKey(e){if(e.target.tagName==='INPUT')return;
 if(e.key==='ArrowLeft')go(current-1);if(e.key==='ArrowRight')go(current+1);
 if(e.key==='Escape'){if(!$('#drawer').hidden)toggle(false);else location.hash=paperRoute(p)}}
 function onResize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(render,120)}
 window.addEventListener('resize',onResize);window.addEventListener('keydown',onKey);
 function failed(){if(dead)return;sheet.replaceChildren();msg.hidden=false;msg.innerHTML=`${l('The browser preview could not load.','浏览器预览暂时不可用。')} <a href="${downloadURL(p)}" target="_blank" rel="noopener">${l('Download PDF','下载 PDF')}</a>`}
 async function render(){
 if(!book||dead)return;
 const id=++stamp;
 job?.cancel();job=null;
 try{
 const pg=await book.getPage(current);if(dead||id!==stamp)return;
 const base=pg.getViewport({scale:1}),width=Math.min(900,box.clientWidth-(window.innerWidth<650?12:56))*scale;
 const viewport=pg.getViewport({scale:width/base.width}), dpr=Math.min(2.25,Math.max(1.4,devicePixelRatio),2650/width,5500/viewport.height);
 const canvas=document.createElement('canvas');canvas.width=Math.floor(viewport.width*dpr);canvas.height=Math.floor(viewport.height*dpr);
 canvas.setAttribute('aria-label',l('Page ','第 ')+current+(zh?' 页':''));
 const task=pg.render({canvasContext:canvas.getContext('2d'),viewport,transform:[dpr,0,0,dpr,0,0]});job=task;await task.promise;
 if(dead||id!==stamp)return;job=null;
 sheet.style.width=viewport.width+'px';sheet.style.height=viewport.height+'px';sheet.style.setProperty('--total-scale-factor',viewport.scale);
 sheet.replaceChildren(canvas);msg.hidden=true;
 const layer=document.createElement('div');layer.className='textLayer';sheet.append(layer);
 const text=new lib.TextLayer({textContentSource:pg.streamTextContent(),container:layer,viewport});
 text.render().catch(()=>layer.remove());
 }catch(e){if(!dead&&id===stamp&&e.name!=='RenderingCancelledException')failed()}
 }
 let lib;go(initial,false);
 (async()=>{try{
 lib=await import('./assets/pdfjs/pdf.min.js');if(dead)return;
 lib.GlobalWorkerOptions.workerSrc=new URL('./assets/pdfjs/pdf.worker.min.js',import.meta.url).href;
 book=await lib.getDocument({url:new URL(p.file+'.pdf',document.baseURI).href,isEvalSupported:false,enableXfa:false,disableRange:!!p.community}).promise;
 if(dead){book.destroy();return}render();
 }catch{failed()}})();
 return {p,go,stop(){dead=true;job?.cancel();book?.destroy();clearTimeout(resizeTimer);window.removeEventListener('resize',onResize);window.removeEventListener('keydown',onKey)}};
}

// The draft lives only in this tab's memory and survives a language switch.
function renderSubmit(){
 if(activeReceipt)return renderReceipt(activeReceipt);
 const d=renderSubmit.draft ||= {};
 if(d.receipt){const receipt=d.receipt;delete renderSubmit.draft;renderReceipt(receipt);return}
 const subjects=[['Partial differential equations','偏微分方程'],['Fluid dynamics','流体力学'],['Analysis','分析学'],['Geometry and topology','几何与拓扑'],['Algebra and number theory','代数与数论'],['Probability and statistics','概率与统计'],['Applied mathematics','应用数学'],['Other','其他']];
 const action=MODERATED?l('Submit for review','提交审核'):l('Publish preprint','发布预印本');
 const upload='<svg class="icon" aria-hidden="true" width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>';
 const main=$('#main');
 main.innerHTML=`<section class="wrap subpage rx-submit">
   <a class="back" href="#/">${ic('left',16)}${l('Back to archive','返回论文库')}</a>
   <h1>${l('Submit a paper','上传论文')}</h1>
   <p class="rx-lead">${MODERATED?l('Your submission stays private until an editor approves it.','稿件通过编辑审核后，才会在论文库公开。'):l('Your preprint will appear in the public archive immediately after upload.','上传成功后，预印本将立即出现在公开论文库中。')}</p>
   <form id="rx-upload" method="post" autocomplete="off">
    <fieldset>
     <div class="rx-entry">
      <label for="rx-file">${l('Manuscript','论文原稿')}</label>
      <div class="rx-drop">
       <label for="rx-file" class="rx-picker">
        <span class="rx-icon">${upload}</span>
        <span class="rx-file-info"><strong id="rx-file-title"></strong><span id="rx-file-desc"></span></span>
        <span class="button" id="rx-browse"></span>
        <input type="file" id="rx-file" accept=".pdf,application/pdf" aria-label="${l('Choose PDF','选择 PDF')}" aria-describedby="rx-file-desc">
       </label>
       <button type="button" id="rx-remove" class="iconbtn" hidden ${label(l('Remove file','移除文件'))}>${ic('close')}</button>
      </div>
      <p id="rx-file-error" role="alert" hidden></p>
      <div id="rx-preview" hidden></div>
     </div>
     <div class="rx-entry">
      <label for="rx-title">${l('Paper title','论文标题')}</label>
      <input class="rx-control" name="title" id="rx-title" required maxlength="300">
     </div>
     <div class="rx-entry">
      <label for="rx-authors">${l('Authors','作者')}</label>
      <input class="rx-control" name="authors" id="rx-authors" required maxlength="300" aria-describedby="rx-author-help">
      <p class="rx-help" id="rx-author-help">${l('Enter names in publication order, separated by commas.','按署名顺序填写作者姓名，多位作者用逗号分隔。')}</p>
     </div>
     <div class="rx-pair">
      <div class="rx-entry">
       <label for="rx-subject">${l('Subject','学科')}</label>
       <select class="rx-control" id="rx-subject" name="subject" required>
        <option value="" disabled selected>${l('Choose a subject','选择学科')}</option>
        ${subjects.map(([s,c])=>`<option value="${s}">${l(s,c)}</option>`).join('')}
       </select>
      </div>
      <div class="rx-entry">
       <label for="rx-keywords">${l('Keywords','关键词')} <span>${l('(optional)','（选填）')}</span></label>
       <input class="rx-control" name="keywords" id="rx-keywords" maxlength="300" placeholder="${l('Separate with commas','用逗号分隔')}">
      </div>
     </div>
     <div class="rx-entry">
      <label class="rx-abstract" for="rx-abstract">${l('Abstract','摘要')}<span id="rx-count"></span></label>
      <textarea class="rx-control" name="abstract" id="rx-abstract" rows="6" required maxlength="4000" aria-describedby="rx-count"></textarea>
     </div>
     <label class="rx-permission"><input type="checkbox" name="consent" value="yes" required><span>${l('I have permission to publish this paper and authorize RoXiv to process the PDF and publish the watermarked copy.','我有权公开这篇论文，并同意由 RoXiv 处理 PDF、公开带水印的版本。')}</span></label>
     <p role="alert" id="rx-error" hidden></p>
     <div class="rx-send"><button class="button primary" type="submit">${action}${ic('right',16)}</button><span role="status"></span></div>
    </fieldset>
    <aside class="rx-notes">
     <section>
      <div class="rx-mark" aria-hidden="true"><span class="art"></span><img alt="" width="30" height="30" src="assets/mark.svg"></div>
      <h2>${l('The public copy','公开版本')}</h2>
      <p>${l('Our server checks your PDF and adds a RoXiv watermark and archive number to the left margin of every page. We keep only the watermarked PDF. Your local file stays unchanged.','服务器会检查 PDF，在每页左侧添加 RoXiv 水印和论文编号。网站仅保留带水印的 PDF，你设备上的原稿不变。')}</p>
      <p>${l('Anyone can download the published PDF. Check the names, links and document metadata before submitting.','论文公开后，任何人都可以下载带水印的 PDF。提交前请检查署名、链接和文档元数据。')}</p>
      <h2>${l('Your receipt','投稿回执')}</h2>
      <p>${l('Save the private code on your receipt. Anyone with this code can withdraw the paper.','请妥善保存回执中的私密凭证。任何持有该凭证的人都能撤下论文。')}</p>
     </section>
    </aside>
   </form>
  </section>`;
 const form=$('#rx-upload'), picker=$('#rx-file'), drop=$('.rx-drop'), remove=$('#rx-remove'), preview=$('#rx-preview');
 const error=$('#rx-error'), fileError=$('#rx-file-error'), submit=$('.rx-send button');
 const fields=['title','authors','subject','abstract','keywords'];
 for(const k of fields)form.elements[k].value=d[k]||'';
 form.elements.consent.checked=!!d.consent;
 function remember(){
  for(const k of fields){const el=form.elements[k];d[k]=el.value;el.setCustomValidity('')}
  d.consent=form.elements.consent.checked;
  $('#rx-count').textContent=d.abstract.length+' / 4000';
  d.error=null;error.hidden=true;
 }
 const messages={
  oversize:l('Choose a PDF no larger than 8 MiB.','请选择不超过 8 MiB 的 PDF。'),
  pages:l('Choose a PDF with 1 to 150 pages.','请选择 1 至 150 页的 PDF。'),
  one:l('Choose one PDF file.','请选择一份 PDF 文件。'),
  badpdf:l('Choose an unencrypted PDF without digital signatures, scripts or attachments.','请选择未加密、无数字签名、脚本或附件的有效 PDF。'),
  invalid:l('Check the paper details and confirm you have permission to publish.','请核对论文信息并确认你有权公开论文。'),
  duplicate:l('This PDF has already been submitted. Check your earlier receipt.','这份 PDF 已提交过，请查看之前的回执。'),
  limit:l('Too many submissions. Please try again later.','提交次数过多，请稍后再试。'),
  unavailable:l('Submissions are temporarily closed. Try again later.','投稿服务暂时关闭，请稍后再试。'),
  busy:l('The archive is busy. Please try again in a moment.','服务繁忙，请稍后再试。'),
  server:l('The archive could not process the submission. Please try again later.','系统暂时无法处理投稿，请稍后重试。'),
  network:l('We could not confirm receipt. Check your connection before retrying.','未能确认投稿结果。请检查网络连接后再试。')
 };
 form.oninput=remember;form.onchange=remember;
 $('#rx-count').textContent=(d.abstract||'').length+' / 4000';
 function paint(){
  if(!form.isConnected)return;
  const f=d.file;
  $('#rx-file-title').textContent=f?f.name:l('Drop your PDF here','将 PDF 拖放到此处');
  $('#rx-file-desc').textContent=f?((f.size/1048576).toFixed(2)+' MiB'+(d.pages?' · '+d.pages+l(d.pages===1?' page':' pages',' 页'):'')):l('One unencrypted PDF · Up to 8 MiB and 150 pages','一份未加密的 PDF · 最多 8 MiB、150 页');
  $('#rx-browse').textContent=f?l('Replace','更换'):l('Choose PDF','选择 PDF');
  remove.hidden=!f;
  drop.classList.toggle('rx-has-file',!!f);
  picker.setAttribute('aria-invalid',String(!!d.fileError));
  fileError.hidden=!d.fileError;fileError.textContent=messages[d.fileError]||'';
  error.hidden=!d.error;error.textContent=messages[d.error]||'';
  preview.hidden=!d.canvas;
  preview.replaceChildren();
  if(d.canvas){
   const details=document.createElement('details'),summary=document.createElement('summary');
   summary.textContent=l('Preview first page before watermarking','预览未加水印的首页');
   details.append(summary,d.canvas);preview.append(details);
  }
  submit.disabled=!!(d.checking||d.sending);
  form.querySelector('fieldset').disabled=!!d.sending;
  form.setAttribute('aria-busy',String(!!d.sending));
  $('.rx-send span').textContent=d.sending?l('Uploading and adding the watermark…','正在上传并添加水印…'):d.checking?l('Checking PDF…','正在检查 PDF…'):'';
 }
 d.paint=paint;paint();
 async function choose(files,clearing=false){
  if(d.sending)return;
  const f=files[0],seq=d.seq=(d.seq||0)+1;
  picker.value='';
  Object.assign(d,{file:null,canvas:null,pages:0,checking:false,fileError:null,error:null});
  function reject(code){
   if(seq!==d.seq)return;
   d.file=null;d.fileError=code;d.checking=false;d.paint();
  }
  if(clearing){d.paint();picker.focus();return}
  if(files.length!==1)return reject('one');
  if(f.size>8388608)return reject('oversize');
  if(!f.size)return reject('badpdf');
  d.file=f;d.checking=true;d.paint();
  let task;
  try{
   const head=new TextDecoder().decode(await f.slice(0,1024).arrayBuffer());
   if(!head.includes('%PDF-'))return reject('badpdf');
   const pdf=await import('./assets/pdfjs/pdf.min.js');
   pdf.GlobalWorkerOptions.workerSrc=new URL('./assets/pdfjs/pdf.worker.min.js',import.meta.url).href;
   if(seq!==d.seq)return;
   task=pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,enableXfa:false,maxImageSize:16000000});
   const book=await task.promise;
   if(seq!==d.seq)return;
   if(book.numPages<1||book.numPages>150)return reject('pages');
   d.pages=book.numPages;
   const first=await book.getPage(1),base=first.getViewport({scale:1});
   const viewport=first.getViewport({scale:Math.min(700/base.width,950/base.height)});
   const c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);
   c.setAttribute('aria-label',l('First page of your manuscript','论文首页'));
   await first.render({canvasContext:c.getContext('2d'),viewport}).promise;
   if(seq===d.seq)d.canvas=c;
  }catch(e){
   if(['InvalidPDFException','PasswordException'].includes(e?.name))reject('badpdf');
   // The server validates the file independently if the preview is unavailable.
  }finally{
   if(task)task.destroy().catch(()=>{});
   if(seq===d.seq){d.checking=false;d.paint()}
  }
 }
 picker.onchange=()=>{if(picker.files?.length)choose([...picker.files])};
 remove.onclick=()=>choose([],true);
 drop.ondragover=e=>{e.preventDefault();if(!d.sending)drop.classList.add('rx-over')};
 drop.ondragleave=e=>{if(!drop.contains(e.relatedTarget))drop.classList.remove('rx-over')};
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('rx-over');choose([...e.dataTransfer.files])};
 form.onsubmit=async e=>{
  e.preventDefault();
  if(d.sending||d.checking)return;
  remember();
  if(!d.file){d.fileError=d.fileError||'one';d.paint();picker.focus();return}
  const data=new FormData();
  for(const k of fields){
   const el=form.elements[k],s=el.value.trim();
   if(el.required&&!s){el.setCustomValidity(l('Complete this field.','请填写此项。'));el.reportValidity();return}
   data.append(k,s);
  }
  if(!form.reportValidity())return;
  data.append('consent','yes');data.append('pdf',d.file,'manuscript.pdf');
  d.sending=true;d.paint();
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),120000);
  let receipt;
  try{
   const res=await fetch(SUBMIT_API+'/submit',{method:'POST',body:data,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:ctl.signal});
   const json=await res.json().catch(()=>null);
   if(res.ok&&json?.id&&json.token&&['pending','published'].includes(json.status))receipt=json;
   else d.error=Object.hasOwn(messages,json?.code)?json.code:({409:'duplicate',413:'oversize',422:'badpdf',429:'limit',503:'busy'})[res.status]||'server';
  }catch{d.error='network'}
  finally{clearTimeout(timeout);d.sending=false}
  if(receipt){
   renderSubmit.draft={receipt};
   updateAfterWrite();
   if($('#rx-upload')){delete renderSubmit.draft;renderReceipt(receipt)}
   else toast(l('Submission received. Open Submit for your receipt.','投稿成功。请回到投稿页查看回执。'));
  }else d.paint();
 };
}

// A receipt is kept only in this tab until it is dismissed or the page reloads.
let activeReceipt=null;
const rxHome=()=>'<a class="back" href="#/">'+ic('left',16)+l('Back to archive','返回论文库')+'</a>';
function updateAfterWrite(){
 if(catalogFetch)catalogFetch.then(()=>loadPapers());
 else loadPapers();
}
function renderReceipt(r){
 activeReceipt=r;
 const id=esc(r.id),key=esc(r.token);
 const link='https://ro-xiv.github.io/#/abs/'+r.id;
 const receipt=['RoXiv · '+l('Private submission receipt','私密投稿回执'),'RoXiv:'+r.id+'v1',link,'',l('Withdrawal code','撤稿凭证'),r.token,'https://ro-xiv.github.io/#/status',l('Keep this file private. Anyone with this code can withdraw this paper.','请勿分享此文件。持有凭证的人可以撤下论文。')].join('\n');
 $('#main').innerHTML=`<section class="wrap subpage rx-submit rx-single" id="rx-receipt">
 ${rxHome()}
 <h1>${l('Your paper is public','论文已公开')}</h1>
 <p class="rx-lead">RoXiv:${id}v1　·　${Number(r.pages)} ${l(r.pages===1?'page':'pages','页')}</p>
 <div class="rx-panel">
 <h2>${l('Save your private receipt','请保存私密投稿回执')}</h2>
 <p>${l('Your withdrawal code disappears when you refresh or close this page. Anyone with this code can withdraw your paper. Keep it private.','刷新或关闭网页后，撤稿凭证会消失。任何持有凭证的人都能撤下论文，请勿分享。')}</p>
 <code class="rx-private" dir="ltr">${key}</code>
 <div class="rx-buttons"><button class="button primary" id="rx-save">${ic('download')}${l('Save receipt','下载回执')}</button><button class="button" id="rx-copy">${ic('copy')}${l('Copy code','复制凭证')}</button></div>
 </div>
 <div class="rx-buttons"><a class="button" href="#/abs/${id}">${ic('book')}${l('View paper','查看论文')}</a><a class="button" href="${SUBMIT_API}/papers/${id}.pdf?download=1" rel="noreferrer">${ic('pdf')}${l('Watermarked PDF','带水印的 PDF')}</a>
 <button class="rx-link" id="rx-done">${l('Submit another paper','继续投稿')}</button></div>
 </section>`;
 window.scrollTo(0,0);
 $('#rx-save').onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([receipt+'\n'],{type:'text/plain;charset=utf-8'}));
  a.download='RoXiv-'+r.id+'-private.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 };
 $('#rx-copy').onclick=async()=>{try{await navigator.clipboard.writeText(r.token);toast(l('Code copied','凭证已复制'))}catch{toast(l('Select the code above to copy it.','请手动选中并复制上面的凭证。'))}};
 $('#rx-done').onclick=()=>{
  if(!confirm(l('Have you saved your receipt? The withdrawal code will be cleared.','确定已经保存回执吗？继续投稿将清除当前撤稿凭证。')))return;
  activeReceipt=null;renderSubmit();
 };
}
function renderStatus(){
 $('#main').innerHTML=`<section class="wrap subpage rx-submit rx-single">${rxHome()}
 <h1>${l('Submission status','查询投稿')}</h1>
 <p class="rx-lead">${l('Use the details on your private receipt to check a paper or withdraw it.','输入投稿回执上的编号和私密凭证，即可查看论文状态或撤稿。')}</p>
 <form id="rx-check" method="post" autocomplete="off">
 <div class="rx-entry"><label for="rx-id">${l('Paper ID','论文编号')}</label><input class="rx-control" type="text" id="rx-id" placeholder="2612.0001" maxlength="32" required spellcheck="false"></div>
 <div class="rx-entry"><label for="rx-token">${l('Withdrawal code','撤稿凭证')}</label><input class="rx-control" id="rx-token" type="password" autocomplete="off" maxlength="64" required spellcheck="false"></div>
 <button class="button primary" type="submit">${l('Check status','查询状态')}${ic('right',16)}</button></form>
 <p id="rx-msg" role="status" hidden></p><div id="rx-result" aria-live="polite"></div></section>`;
 const form=$('#rx-check'),result=$('#rx-result'),msg=$('#rx-msg');
 let seq=0;
 form.oninput=()=>{seq++;result.replaceChildren();msg.hidden=true};
 form.onsubmit=e=>{
  e.preventDefault();
  const id=$('#rx-id').value.trim().replace(/^roxiv\s*[:：]?\s*/i,'').replace(/v1$/i,'').trim(),token=$('#rx-token').value.trim();
  const match=l('Check the paper ID and withdrawal code on your receipt.','请核对回执上的论文编号和撤稿凭证。');
  const note=t=>{msg.textContent=t;msg.hidden=false};
  result.replaceChildren();
  if(!/^\d{4}\.\d{4,10}$/.test(id)||!(/^[\da-f]{42}$/.test(token)))return note(match);
  async function check(removing){
   const ticket=++seq;
   result.replaceChildren();
   note(removing?l('Withdrawing…','正在撤稿…'):l('Checking…','正在查询…'));
   const data=new FormData();data.append('id',id);data.append('token',token);
   const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),35000);
   try{
    const res=await fetch(SUBMIT_API+(removing?'/withdraw':'/receipt'),{method:'POST',body:data,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:ctl.signal});
    const row=await res.json();
    if(removing&&row.status==='withdrawn'){
     if(activeReceipt?.id===id)activeReceipt=null;
     updateAfterWrite();
    }
    if(!form.isConnected||ticket!==seq)return;
    if(res.status===404)return note(match);
    if(res.status===429)return note(l('Too many checks. Please try again later.','查询过于频繁，请稍后重试。'));
    if(!res.ok||row.id!==id||!['published','hidden','withdrawn'].includes(row.status))throw Error();
    const live=row.status==='published',gone=row.status==='withdrawn';
    const title=live?l('Public','已公开'):gone?l('Withdrawn','已撤稿'):l('Hidden by an editor','已由管理员下架');
    msg.hidden=true;
    result.innerHTML=`<section class="rx-panel"><h2>${title} · RoXiv:${esc(id)}</h2>
    <p dir="auto">${gone?l('This paper has been withdrawn. The archive no longer serves its PDF.','论文已撤回，本站不再提供这份 PDF。'):esc(row.title)}</p>
    ${!gone?`<div class="rx-buttons">${live?`<a class="button" href="#/abs/${esc(id)}">${l('View paper','查看论文')}</a>`:''}<button class="rx-link" id="rx-ask">${l('Withdraw paper','申请撤稿')}</button></div>
    <div id="rx-confirm" hidden><p>${l('This permanently removes the paper from RoXiv. Copies people already downloaded will remain.','撤稿将永久移除本站的这篇论文，无法恢复。已被他人下载的副本不会被收回。')}</p>
    <div class="rx-buttons"><button class="button" id="rx-cancel">${l('Cancel','取消')}</button><button class="button primary" id="rx-remove-paper">${l('Permanently withdraw','确认永久撤稿')}</button></div></div>`:''}</section>`;
    if(!gone){
     const ask=$('#rx-ask'),panel=$('#rx-confirm');
     ask.onclick=()=>{ask.hidden=true;panel.hidden=false;$('#rx-cancel').focus()};
     $('#rx-cancel').onclick=()=>{ask.hidden=false;panel.hidden=true;ask.focus()};
     $('#rx-remove-paper').onclick=()=>check(true);
    }else $('#rx-token').value='';
   }catch{if(form.isConnected&&ticket===seq)note(l('Status unavailable. Try checking again in a moment.','暂时无法获取状态，请稍后重新查询。'))}
   finally{clearTimeout(timeout)}
  }
  check(false);
 };
}
function renderManage(){
 $('#main').innerHTML=`<section class="wrap subpage rx-submit rx-single">${rxHome()}
 <h1>${l('Editor access','编辑入口')}</h1>
 <p class="rx-lead">${l('The archive owner can take down or restore submissions. Taking a paper down also disables its public PDF link.','管理员可下架或恢复读者投稿。下架后，论文将从公开目录移除，原 PDF 链接也会失效。')}</p>
 <div class="rx-panel"><h2>${l('Manage submissions','管理投稿')}</h2><p>${l('Sign in with the account that owns the archive. Readers and authors do not need to sign in.','请用站点所有者的账号登录管理后台。阅读和投稿无需登录。')}</p>
 <div class="rx-buttons"><a class="button primary" href="${SUBMIT_API.slice(0,-4)}/admin" target="_blank" rel="noopener noreferrer">${l('Open editor dashboard','进入管理后台')}${ic('right',16)}</a>
 <a class="rx-link" href="#/status">${l('Author withdrawal','作者撤稿')}</a></div></div></section>`;
}

route();
loadPapers();

