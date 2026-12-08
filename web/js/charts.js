/* Charts for web/map.html: hand-rolled SVG, no libraries. Reads DATA only.
   window.renderChart(id, host) is called by map.js when a chart tab is chosen. */
(function(){
  "use strict";
  if(typeof DATA==="undefined"||!DATA)return;
  const NS="http://www.w3.org/2000/svg";
  const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const isDark=()=>document.documentElement.getAttribute("data-theme")==="dark"
    ||(!document.documentElement.getAttribute("data-theme")
       &&matchMedia("(prefers-color-scheme: dark)").matches);
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const fmt=n=>Math.round(n).toLocaleString("en");
  const pct=n=>(100*n).toFixed(n<.1?1:0)+"%";
  const tip=document.getElementById("tip");
  function showTip(html,ev){tip.innerHTML=html;tip.style.opacity=1;
    const w=tip.offsetWidth,h=tip.offsetHeight;
    tip.style.left=Math.min(ev.clientX+14,innerWidth-w-8)+"px";
    tip.style.top=Math.max(ev.clientY-h-12,8)+"px";}
  const hideTip=()=>tip.style.opacity=0;

  const YEARS=DATA.years;
  const ctyIds=[4,1,2,3].filter(c=>DATA.counties[c]);
  const ctyCol=c=>DATA.counties[c][isDark()?"dark":"light"];
  const ctyName=c=>DATA.counties[c].name;
  const byId={};DATA.places.forEach(p=>byId[p[0]]={id:p[0],name:p[1],cty:p[3],tier:p[6]});

  // ---- tiny SVG toolkit ----------------------------------------------------
  const el=(n,a,txt)=>{const e=document.createElementNS(NS,n);
    for(const k in a)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;return e;};
  const W=900,PAD={l:56,r:20,t:12,b:34};
  function frame(h,xDom,yDom,opts){
    opts=opts||{};
    const svg=el("svg",{viewBox:`0 0 ${W} ${h}`,role:"img","aria-label":opts.label||"chart"});
    const iw=W-PAD.l-(opts.padR||PAD.r),ih=h-PAD.t-PAD.b;
    const x=v=>PAD.l+(v-xDom[0])/(xDom[1]-xDom[0]||1)*iw;
    const y=v=>PAD.t+ih-(v-yDom[0])/(yDom[1]-yDom[0]||1)*ih;
    const grid=el("g",{class:"grid"}),axis=el("g",{class:"axis"});
    const yt=opts.yTicks||niceTicks(yDom[0],yDom[1],5);
    yt.forEach(t=>{grid.appendChild(el("line",{x1:PAD.l,x2:PAD.l+iw,y1:y(t),y2:y(t)}));
      axis.appendChild(el("text",{x:PAD.l-8,y:y(t)+4,"text-anchor":"end"},
        opts.yFmt?opts.yFmt(t):fmt(t)));});
    let ticks=opts.xTicks;
    if(!ticks){let last=-1e9;   // time axis: label only years that do not collide
      ticks=YEARS.filter(t=>{const xx=x(t);if(xx-last>=34){last=xx;return true;}return false;});}
    ticks.forEach(t=>{
      axis.appendChild(el("text",{x:x(t),y:h-PAD.b+16,"text-anchor":"middle"},
        opts.xLabels?opts.xLabels(t):t));});
    svg.appendChild(grid);svg.appendChild(axis);
    return {svg,x,y,iw,ih,h};
  }
  function niceTicks(lo,hi,n){
    const span=hi-lo||1,step0=span/n,mag=Math.pow(10,Math.floor(Math.log10(step0)));
    const step=[1,2,2.5,5,10].map(m=>m*mag).find(s=>s>=step0)||mag*10;
    const out=[];for(let v=Math.ceil(lo/step)*step;v<=hi+1e-9;v+=step)out.push(+v.toFixed(10));
    return out;}
  function figure(title,cap){
    const f=document.createElement("figure");f.className="fig";
    f.innerHTML=`<h2>${esc(title)}</h2>`+(cap?`<p class="cap">${cap}</p>`:"");
    return f;}
  function legend(items){
    const d=document.createElement("div");d.className="fig-legend";
    d.innerHTML=items.map(i=>`<span class="item"><span class="dot" style="background:${i[1]}"></span>${esc(i[0])}</span>`).join("");
    return d;}
  function note(txt){const p=document.createElement("p");p.className="fig-note";p.innerHTML=txt;return p;}
  // a line that breaks where a county has no list for the next campaign
  function seriesPath(pts,x,y){
    let d="";let prev=null;
    pts.forEach(p=>{
      const cont=prev&&prev.next;   // prev connects to p when consecutive campaigns
      d+=(cont?"L":"M")+x(p.x).toFixed(1)+" "+y(p.y).toFixed(1)+" ";prev=p;});
    return d;}
  // hover on a vertical band per x value
  function bands(fr,xs,html){
    xs.forEach((xv,i)=>{
      const lo=i?(xs[i-1]+xv)/2:xv-8,hi=i<xs.length-1?(xs[i+1]+xv)/2:xv+8;
      const r=el("rect",{class:"hit",x:fr.x(lo),y:PAD.t,width:Math.max(4,fr.x(hi)-fr.x(lo)),height:fr.ih});
      r.addEventListener("pointermove",ev=>showTip(html(xv,i),ev));
      r.addEventListener("click",ev=>showTip(html(xv,i),ev));   // tap
      r.addEventListener("pointerleave",hideTip);
      fr.svg.appendChild(r);});}
  const xDomain=()=>[YEARS[0]-2,YEARS[YEARS.length-1]+2];
  // year-note ticks: mark years with a notice under the axis
  function noteMarks(fr){
    Object.keys(DATA.yearNotes||{}).forEach(y=>{
      const m=el("circle",{cx:fr.x(+y),cy:fr.h-PAD.b+28,r:2.5,fill:cssv("--accent")});
      m.appendChild(el("title",{},y+": "+DATA.yearNotes[y]));fr.svg.appendChild(m);});}

  // ---- 1. county trends ----------------------------------------------------
  function trends(host){
    const tr={};ctyIds.forEach(c=>{tr[c]={};(DATA.trends[c]||[]).forEach(r=>tr[c][r[0]]={tax:r[1],ab:r[2]});});
    function lineChart(title,cap,val,yFmt,yDom){
      const f=figure(title,cap);
      const mx=Math.max(...ctyIds.flatMap(c=>YEARS.filter(y=>tr[c][y]).map(y=>val(tr[c][y]))));
      const fr=frame(300,xDomain(),yDom||[0,mx*1.05],{yFmt,label:title});
      ctyIds.forEach(c=>{
        const pts=YEARS.map((y,i)=>tr[c][y]?{x:y,y:val(tr[c][y]),i}:null).filter(Boolean);
        pts.forEach((p,k)=>{p.next=pts[k+1]&&pts[k+1].i===p.i+1;});
        fr.svg.appendChild(el("path",{d:seriesPath(pts,fr.x,fr.y),fill:"none",
          stroke:ctyCol(c),"stroke-width":2,"stroke-linejoin":"round"}));
        pts.forEach(p=>fr.svg.appendChild(el("circle",{cx:fr.x(p.x),cy:fr.y(p.y),r:3,fill:ctyCol(c),
          stroke:cssv("--surface"),"stroke-width":1})));});
      noteMarks(fr);
      bands(fr,YEARS,(y)=>`<b>${y}</b>`+ctyIds.map(c=>tr[c][y]
        ?`<br><span style="color:${ctyCol(c)}">●</span> ${ctyName(c)}: ${yFmt(val(tr[c][y]))}`
        :`<br><span class="m">${ctyName(c)}: no list</span>`).join(""));
      f.appendChild(fr.svg);
      f.appendChild(legend(ctyIds.map(c=>[ctyName(c),ctyCol(c)])));
      host.appendChild(f);}
    lineChart("Taxable selišta per county",
      "Total taxable <i>selišta</i> in each county's list. A line is broken wherever a county has no list in the next campaign.",
      r=>r.tax,fmt);
    lineChart("Abandoned share per county",
      "Abandoned ÷ (taxable + abandoned) <i>selišta</i>. Where lists record no abandoned count the share is zero.",
      r=>{const t=r.tax+r.ab;return t?r.ab/t:0;},pct,[0,Math.max(.05,...ctyIds.flatMap(c=>
        YEARS.filter(y=>tr[c][y]).map(y=>{const r=tr[c][y],t=r.tax+r.ab;return t?r.ab/t:0;})))*1.1]);
    host.appendChild(note("Orange dots under the axis mark years with a notice on the maps. Counties missing from a year have no list in the source, not zero selišta."));
  }

  // ---- 2. causes over time -----------------------------------------------------
  const CATS=[["b","Burned","#e8590c"],["t","Turks / enemy","#a35bd1"],["d","Deaths","#1f1f1f"],
    ["s","Deserted","#b08a4a"],["x","No cause given","#898781"]];
  function stacked(host,title,cap,xs,series,valueAt,yFmt,labelOf,opts){
    opts=opts||{};
    const f=figure(title,cap);
    const tot=xs.map((x,i)=>series.reduce((s,sr)=>s+valueAt(sr,i),0));
    const yMax=opts.yMax||Math.max(...tot)*1.05||1;
    const fr=frame(300,[-.6,xs.length-.4],[0,yMax],{yFmt,xTicks:xs.map((_,i)=>i),
      xLabels:i=>xs[i],label:title});
    const bw=Math.min(36,fr.iw/xs.length*.7);
    xs.forEach((x,i)=>{let acc=0;
      series.forEach(sr=>{const v=valueAt(sr,i);if(!(v>0))return;
        const r=el("rect",{x:fr.x(i)-bw/2,width:bw,y:fr.y(acc+v),height:Math.max(.5,fr.y(acc)-fr.y(acc+v)),fill:sr.col});
        fr.svg.appendChild(r);acc+=v;});});
    bands(fr,xs.map((_,i)=>i),i=>`<b>${xs[i]}</b>`+series.slice().reverse().map(sr=>{
      const v=valueAt(sr,i);return v>0?`<br><span style="color:${sr.col}">●</span> ${esc(sr.label)}: ${labelOf?labelOf(v,i):yFmt(v)}`:"";}).join(""));
    f.appendChild(fr.svg);
    f.appendChild(legend(series.map(s=>[s.label,s.col])));
    host.appendChild(f);}
  function causes(host){
    const ys=DATA.statusYears;
    const cnt={};CATS.forEach(c=>cnt[c[0]]=ys.map(y=>(DATA.status[y]||[]).filter(e=>e[2].includes(c[0])).length));
    stacked(host,"Places reporting each cause",
      "Number of places whose list gives each cause that year. A place with two causes counts under both.",
      ys,CATS.map(c=>({k:c[0],label:c[1],col:c[0]==="d"?cssv("--ink"):c[2]})),
      (sr,i)=>cnt[sr.k][i],fmt);
    const stated=ys.map(y=>(DATA.status[y]||[]).reduce((s,e)=>s+((e[2].length===1&&e[2][0]==="x")?0:(e[1]||0)),0));
    const none=ys.map(y=>(DATA.status[y]||[]).reduce((s,e)=>s+((e[2].length===1&&e[2][0]==="x")?(e[1]||0):0),0));
    stacked(host,"Abandoned selišta, with and without a stated cause",
      "Abandoned <i>selišta</i> summed over places. Many lists give a count but no reason.",
      ys,[{label:"Cause stated",col:cssv("--accent")},{label:"No cause given",col:"#898781"}],
      (sr,i)=>sr.label==="Cause stated"?stated[i]:none[i],fmt);
    host.appendChild(note("Only 17 of the 23 campaigns record why selišta were abandoned, so other years are not shown."));
  }

  // ---- 3. holders and widows ---------------------------------------------------
  function holders(host){
    const HG=DATA.holderGroups,ys=YEARS.filter(y=>DATA.holderTotals[y]);
    const shareCol=g=>g[0]==="u"?"#898781":g[2];
    stacked(host,"Who held the selišta",
      "Share of each year's taxable <i>selišta</i> by holder group (from the institution and title fields; unnamed individuals are “Other”).",
      ys,HG.map(g=>({k:g[0],label:g[1],col:shareCol(g)})),
      (sr,i)=>{const t=DATA.holderTotals[ys[i]],tot=Object.values(t).reduce((a,b)=>a+b,0);
        return tot?(t[sr.k]||0)/tot:0;},pct,(v,i)=>pct(v),{yMax:1});
    // widows, heirs, orphans
    const f=figure("Widows, heirs and orphans among the taxpayers",
      "Share of each list's entries whose family-status field says <i>relicta</i> (widow), <i>heredes</i> (heirs) or <i>orphani</i> (orphans). The vocabulary changes in 1570.");
    const fy=YEARS.filter(y=>DATA.family[y]);
    const S=[["Widows (relicta)",1,"#9c6ade"],["Heirs (heredes)",2,"#e0a030"],["Orphans (orphani)",3,"#d95926"]];
    const share=(y,k)=>DATA.family[y][k]/DATA.family[y][0];
    const mx=Math.max(.05,...fy.flatMap(y=>S.map(s=>share(y,s[1]))))*1.1;
    const fr=frame(280,xDomain(),[0,mx],{yFmt:pct,label:"Family status"});
    S.forEach(s=>{
      const pts=fy.map(y=>({x:y,y:share(y,s[1]),i:YEARS.indexOf(y)}));
      pts.forEach((p,k)=>{p.next=pts[k+1]&&pts[k+1].i===p.i+1;});
      fr.svg.appendChild(el("path",{d:seriesPath(pts,fr.x,fr.y),fill:"none",stroke:s[2],"stroke-width":2}));
      pts.forEach(p=>fr.svg.appendChild(el("circle",{cx:fr.x(p.x),cy:fr.y(p.y),r:3,fill:s[2],
        stroke:cssv("--surface"),"stroke-width":1})));});
    fr.svg.appendChild(el("line",{x1:fr.x(1569),x2:fr.x(1569),y1:PAD.t,y2:PAD.t+fr.ih,
      stroke:cssv("--muted"),"stroke-dasharray":"4 3"}));
    fr.svg.appendChild(el("text",{x:fr.x(1569)-4,y:PAD.t+10,"text-anchor":"end",class:"lbl"},"wording changes in 1570"));
    noteMarks(fr);
    bands(fr,fy,y=>`<b>${y}</b> · ${fmt(DATA.family[y][0])} entries`+S.map(s=>
      `<br><span style="color:${s[2]}">●</span> ${s[0]}: ${fmt(DATA.family[y][s[1]])} (${pct(share(y,s[1]))})`).join(""));
    f.appendChild(fr.svg);f.appendChild(legend(S.map(s=>[s[0],s[2]])));
    host.appendChild(f);
    host.appendChild(note("Holder shares compare years whose lists cover different counties, so changes partly reflect which counties were listed."));
  }

  // ---- 4. data quality --------------------------------------------
  function places(host){
    // quality: located places per list, by confidence tier
    const tiers=[["Highly confident location","var(--good)",0],["Approximate (fuzzy)","var(--warn)",1],["Not located","var(--crit)",2]];
    const tc=YEARS.map(y=>[0,1,2].map(t=>(DATA.burden[y]||[]).filter(e=>byId[e[0]]&&byId[e[0]].tier===t).length));
    stacked(host,"How well the places of each list are located",
      "Places in each list by location confidence (green: identified; yellow: only to the area; red: not located).",
      YEARS,tiers.map(t=>({k:t[2],label:t[0],col:cssv(t[1].slice(4,-1))||"#888"})),
      (sr,i)=>tc[i][sr.k],fmt);
    // coverage matrix: entries per county and list
    const f3=figure("Entries per county and list","Number of entries each county's list contributes; an empty cell means the source has no list for that county that year.");
    const cnt={};ctyIds.forEach(c=>{cnt[c]={};});
    YEARS.forEach(y=>(DATA.burden[y]||[]).forEach(e=>{const p=byId[e[0]];if(p)cnt[p.cty][y]=(cnt[p.cty][y]||0)+1;}));
    const mxc=Math.max(...ctyIds.flatMap(c=>Object.values(cnt[c])));
    const cw=(W-PAD.l-PAD.r)/YEARS.length,ch=26,hh=ctyIds.length*ch+PAD.t+PAD.b;
    const svg=el("svg",{viewBox:`0 0 ${W} ${hh}`,role:"img","aria-label":"Entries per county and list"});
    const ax=el("g",{class:"axis"});svg.appendChild(ax);
    ctyIds.forEach((c,r)=>{
      ax.appendChild(el("text",{x:PAD.l-8,y:PAD.t+r*ch+ch/2+4,"text-anchor":"end"},ctyName(c)));
      YEARS.forEach((y,i)=>{const n=cnt[c][y]||0;
        const rc=el("rect",{x:PAD.l+i*cw+1,y:PAD.t+r*ch+1,width:cw-2,height:ch-2,rx:2,
          fill:n?ctyCol(c):cssv("--ring"),"fill-opacity":n?.25+.75*Math.sqrt(n/mxc):1});
        const say=ev=>showTip(`<b>${ctyName(c)} · ${y}</b><br>${n?fmt(n)+" places":"no list"}`,ev);
        rc.addEventListener("pointermove",say);
        rc.addEventListener("click",say);   // tap
        rc.addEventListener("pointerleave",hideTip);svg.appendChild(rc);});});
    YEARS.forEach((y,i)=>ax.appendChild(el("text",{x:PAD.l+i*cw+cw/2,y:hh-PAD.b+16,"text-anchor":"middle"},y)));
    f3.appendChild(svg);host.appendChild(f3);
  }

  const RENDER={"c-trends":trends,"c-causes":causes,"c-holders":holders,"c-places":places};
  window.renderChart=function(id,host){
    host.textContent="";
    if(RENDER[id])RENDER[id](host);
    // on phones each chart scrolls sideways inside this box (css/charts.css)
    host.querySelectorAll(".fig>svg").forEach(s=>{
      const d=document.createElement("div");d.className="fig-scroll";
      s.replaceWith(d);d.appendChild(s);});
  };

  // ---- the page: one tab per chart group -------------------------------------
  const PAGES=[
    ["c-trends","County trends","Taxable and abandoned selišta in each county, list by list"],
    ["c-causes","Abandonment causes","Why selišta were abandoned, year by year"],
    ["c-holders","Holders & widows","Who held the land, and widows, heirs and orphans among the taxpayers"],
    ["c-places","Data quality","How well the places of each list are located, and which counties have lists"]];
  const tabsHost=document.getElementById("tabs-charts"),body=document.getElementById("chart-body");
  if(tabsHost&&body){
    let cur=PAGES[0][0];
    tabsHost.innerHTML=PAGES.map(t=>`<button class="tab" role="tab" type="button" data-view="${t[0]}" aria-selected="false">${t[1]}</button>`).join("");
    const show=(id,first)=>{
      if(!PAGES.some(t=>t[0]===id))id=PAGES[0][0];
      cur=id;hideTip();
      tabsHost.querySelectorAll(".tab").forEach(b=>b.setAttribute("aria-selected",b.dataset.view===id));
      document.getElementById("sub").textContent=PAGES.find(t=>t[0]===id)[2];
      window.renderChart(id,body);
      if(!first)history.replaceState(null,"",id===PAGES[0][0]?location.pathname:"#"+id);};
    tabsHost.querySelectorAll(".tab").forEach(b=>b.onclick=()=>show(b.dataset.view));
    // width only: a phone's address bar resizes the height while scrolling,
    // and redrawing then would jump the charts back to their left edge
    let lastW=innerWidth;
    addEventListener("resize",()=>{
      if(innerWidth!==lastW){lastW=innerWidth;window.renderChart(cur,body);}});
    // a tapped tooltip goes away on scroll or a tap elsewhere
    addEventListener("scroll",hideTip,{capture:true,passive:true});
    addEventListener("pointerdown",ev=>{if(!ev.target.closest("svg"))hideTip();});
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>window.renderChart(cur,body));
    show(location.hash.slice(1)||PAGES[0][0],true);
  }
})();
