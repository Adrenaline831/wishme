(() => {
  const names=new Set(["index.html","intro.html","main.html","archive.html","stats.html","letter.html"]);
  const base=new URL("./",location.href);
  let cleanup=null, request=0;
  function initialize(){
    if(cleanup)cleanup();
    cleanup=window.initGlobe() || window.initStats() || null;
  }
  function localPage(url){
    if(url.origin!==location.origin || !url.pathname.startsWith(base.pathname))return false;
    const name=url.pathname.slice(base.pathname.length);
    return (name==="" || names.has(name)) && !url.hash;
  }
  async function navigate(url, push){
    const id=++request;
    try{
      const resource=new URL(url.href);
      resource.searchParams.set("_view","2");
      const response=await fetch(resource.href,{cache:"no-cache"});
      if(!response.ok)throw new Error("Page unavailable");
      const html=await response.text();
      const doc=new DOMParser().parseFromString(html,"text/html");
      const main=doc.querySelector("main.postcard"), nav=doc.querySelector("nav.page-nav");
      if(!main || !nav)throw new Error("Invalid page");
      if(id!==request)return;
      if(cleanup){cleanup();cleanup=null}
      document.querySelector("main.postcard").replaceWith(main);
      document.querySelector("nav.page-nav").replaceWith(nav);
      document.title=doc.title;
      if(push)history.pushState({}, "", url.href);
      initialize();
      window.scrollTo({top:0,behavior:"auto"});
      main.tabIndex=-1;main.focus({preventScroll:true});
    }catch(error){
      if(id===request)location.href=url.href;
    }
  }
  document.addEventListener("submit",event=>{
    if(event.target.id!=="attention-form")return;
    event.preventDefault();
    const answer=event.target.querySelector("input").value.trim();
    const result=event.target.querySelector("#attention-result");
    result.textContent=answer==="0204Stasof"?"Верно! Можно начинать открытку.":"Почитай инструкцию в README и попробуй ещё раз.";
  });
  document.addEventListener("click",event=>{
    if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    const link=event.target.closest("a[href]");
    if(!link || link.target || link.hasAttribute("download"))return;
    const url=new URL(link.href);
    if(!localPage(url))return;
    event.preventDefault();
    if(url.href===location.href)return;
    navigate(url,true);
  });
  window.addEventListener("popstate",()=>{
    const url=new URL(location.href);
    if(localPage(url))navigate(url,false);
    else location.reload();
  });
  initialize();
})();
