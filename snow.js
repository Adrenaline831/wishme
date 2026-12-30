(() => {
  const mobile=window.matchMedia("(max-width: 768px), (pointer: coarse)");
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const particles=document.createDocumentFragment();
  if(mobile.matches || reduced.matches)return;
  for(let i=0;i<8;i++){
    const s=document.createElement("span");
    s.className="snow";
    s.textContent="•";
    s.setAttribute("aria-hidden","true");
    s.style.left=(i*12.5+Math.random()*8)+"vw";
    s.style.animationDuration=(20+Math.random()*12)+"s";
    s.style.animationDelay=(-Math.random()*25)+"s";
    particles.append(s);
  }
  document.body.append(particles);
})();
