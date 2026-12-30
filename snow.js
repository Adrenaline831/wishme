for(let i=0;i<30;i++){
  const s=document.createElement("span");
  s.className="snow";s.textContent="•";s.setAttribute("aria-hidden","true");
  s.style.cssText="left:"+Math.random()*100+"vw;animation-duration:"+(7+Math.random()*9)+"s;animation-delay:-"+Math.random()*9+"s";
  document.body.append(s);
}
