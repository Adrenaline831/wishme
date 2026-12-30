window.initStats = function () {
  const button=document.getElementById("count-btn");
  if(!button)return null;
  let timer=null;

button.addEventListener("click",function(){
  const el=document.getElementById("me"), button=this;
  button.disabled=true;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){el.textContent="1000+";button.disabled=false;return}
  let n=0;
  timer=setInterval(()=>{
    n=Math.min(n+23,1000);el.textContent=n===1000?"1000+":n;
    if(n===1000){clearInterval(timer);button.disabled=false}
  },30);
});

  return ()=>{if(timer!==null)clearInterval(timer)};
};
