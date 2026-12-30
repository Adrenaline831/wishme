window.initGlobe = function () {
  const data=document.getElementById("note-data");
  if(!data)return null;
  const line=data.textContent.trim();
  const R=JSON.parse(line.slice(8).split(".split(")[0]).split("|");
  let shakeTimer=null;

const list=document.getElementById("list"), count=document.getElementById("count"), btn=document.getElementById("btn");
const globe=document.getElementById("globe"), paper=document.getElementById("paper"), current=document.getElementById("current"), empty=document.getElementById("empty");
const total=R.length, storageKey="wishme-notes-v1";
let drawn=[], busy=false;
try {
  const saved=JSON.parse(localStorage.getItem(storageKey)||"[]");
  if(Array.isArray(saved)) drawn=[...new Set(saved.filter(i=>Number.isInteger(i)&&i>=0&&i<total))];
} catch(e) {}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(drawn))}catch(e){}}
function showNote(i){
  paper.hidden=false;
  if(paper.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    paper.animate([
      {opacity:0,transform:"translate(-50%,20%) rotate(15deg) scale(.5)"},
      {opacity:1,transform:"translate(-50%,-50%) rotate(-10deg) scale(1)"}
    ],{duration:450,easing:"ease-out"});
  }
  current.textContent=R[i];
  current.hidden=false;
}
function addRow(i,position){
  const li=document.createElement("li"), b=document.createElement("button"), num=document.createElement("b");
  b.type="button"; num.textContent=String(position+1)+".";
  b.append(num,R[i]);
  b.addEventListener("click",()=>{if(busy)return;showNote(i);current.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"})});
  li.append(b);list.append(li);
}
function updateProgress(){
  count.textContent=drawn.length+"/"+total;
  empty.hidden=drawn.length>0;
  btn.disabled=busy||drawn.length===total;
  btn.textContent=drawn.length===total?"Все записки собраны":busy?"Шар трясётся…":"Встряхнуть шар";
}
const compact=window.matchMedia("(max-width: 768px), (pointer: coarse), (prefers-reduced-motion: reduce)").matches;
for(let i=0;i<(compact?12:24);i++){
  const f=document.createElement("span");f.className="flake";
  const size=2+Math.random()*3;
  f.style.left=(5+Math.random()*90)+"%";f.style.top=(5+Math.random()*88)+"%";
  f.style.width=size+"px";f.style.height=size+"px";
  f.style.setProperty("--dx",(Math.random()*90-45)+"px");
  f.style.setProperty("--dy",(-20-Math.random()*65)+"px");
  document.getElementById("flakes").append(f);
}
drawn.forEach(addRow);
if(drawn.length)showNote(drawn[drawn.length-1]);
updateProgress();
btn.addEventListener("click",()=>{
  if(busy||drawn.length===total)return;
  const remaining=R.map((_,i)=>i).filter(i=>!drawn.includes(i));
  const chosen=remaining[Math.floor(Math.random()*remaining.length)];
  busy=true;updateProgress();
  paper.hidden=true;current.hidden=true;
  globe.classList.remove("shaking");void globe.offsetWidth;globe.classList.add("shaking");
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  shakeTimer=setTimeout(()=>{
    globe.classList.remove("shaking");
    drawn.push(chosen);save();addRow(chosen,drawn.length-1);
    showNote(chosen);busy=false;updateProgress();
  },reduced?80:950);
});


  return ()=>{if(shakeTimer!==null)clearTimeout(shakeTimer)};
};
