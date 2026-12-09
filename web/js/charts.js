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
    placeSize(host);
    rates(host);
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
    abandonScatter(host);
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
    concentration(host);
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

  // ---- 5. turnover: new places, lost places, who held on --------------------
  // DATA.turnStats[year][county] = [previous list, places now, places then,
  //   new, lost, mostly-same, some-changed, mostly-new holders,
  //   selišta kept by a past holder, selišta compared]
  function turnover(host){
    const TS=DATA.turnStats||{};
    const MIN=20;   // lists with fewer places than this give meaningless shares
    const rec=(y,c)=>{const a=(TS[y]||{})[c];return a?{py:a[0],n:a[1],pn:a[2],nw:a[3],lost:a[4],
      same:a[5],mix:a[6],chg:a[7],cont:a[8],tot:a[9]}:null;};
    const ys=YEARS.filter(y=>ctyIds.some(c=>rec(y,c)));
    function lines(title,cap,val,ok,tipTxt){
      const f=figure(title,cap);
      const fr=frame(280,xDomain(),[0,1],{yFmt:pct,label:title});
      ctyIds.forEach(c=>{
        const pts=ys.filter(y=>{const r=rec(y,c);return r&&ok(r);})
          .map(y=>({x:y,y:val(rec(y,c)),i:YEARS.indexOf(y)}));
        pts.forEach(p=>{p.next=true;});
        if(!pts.length)return;
        fr.svg.appendChild(el("path",{d:seriesPath(pts,fr.x,fr.y),fill:"none",stroke:ctyCol(c),
          "stroke-width":2,"stroke-linejoin":"round"}));
        pts.forEach(p=>fr.svg.appendChild(el("circle",{cx:fr.x(p.x),cy:fr.y(p.y),r:3,fill:ctyCol(c),
          stroke:cssv("--surface"),"stroke-width":1})));});
      noteMarks(fr);
      bands(fr,ys,y=>`<b>${y}</b>`+ctyIds.map(c=>{const r=rec(y,c);
        return r&&ok(r)?`<br><span style="color:${ctyCol(c)}">●</span> ${ctyName(c)}: ${pct(val(r))} <span class="m">${tipTxt(r)}</span>`
          :`<br><span class="m">${ctyName(c)}: ${r?"too few places to compare":"no earlier list to compare"}</span>`;}).join(""));
      f.appendChild(fr.svg);f.appendChild(legend(ctyIds.map(c=>[ctyName(c),ctyCol(c)])));
      host.appendChild(f);}
    // 1. who held on
    lines("Did the same people hold on?",
      "Share of the <i>selišta</i> in places listed in both a county's list and its previous one that were held by a person or institution that also held there in the previous list.",
      r=>r.tot?r.cont/r.tot:0,r=>r.tot>0&&r.n>=MIN&&r.pn>=MIN,
      r=>`since ${r.py} · ${fmt(r.cont)} of ${fmt(r.tot)} selišta`);
    // 2. new and lost places
    lines("Places new to a list",
      "Share of a list's places that the county's previous list did not have.",
      r=>r.nw/r.n,r=>r.n>=MIN&&r.pn>=MIN,
      r=>`${r.nw} of ${r.n} places · previous list ${r.py}`);
    lines("Places missing from a list",
      "Share of the previous list's places that the county's next list no longer has. Lists differ in scope, so this is partly a matter of which places each one covers.",
      r=>r.lost/r.pn,r=>r.n>=MIN&&r.pn>=MIN,
      r=>`${r.lost} of ${r.pn} places from ${r.py}`);
    // 3. all counties together: how many places kept most of their holders
    const pool=ys.map(y=>{const o={same:0,mix:0,chg:0};ctyIds.forEach(c=>{const r=rec(y,c);
      if(r&&r.n>=MIN&&r.pn>=MIN){o.same+=r.same;o.mix+=r.mix;o.chg+=r.chg;}});return o;});
    const yy=ys.filter((y,i)=>pool[i].same+pool[i].mix+pool[i].chg>0);
    const pp=pool.filter(o=>o.same+o.mix+o.chg>0);
    stacked(host,"How many places kept their holders",
      "Places listed in both a county's list and its previous one, by how much of their land was held by the same people (all four counties together).",
      yy,[{k:"same",label:"Mostly the same holders",col:"#1baf7a"},{k:"mix",label:"Some holders changed",col:"#eda100"},
        {k:"chg",label:"Mostly new holders",col:"#d95926"}],
      (sr,i)=>{const o=pp[i],t=o.same+o.mix+o.chg;return t?o[sr.k]/t:0;},pct,
      (v,i)=>{const o=pp[i];return pct(v)+" of "+fmt(o.same+o.mix+o.chg)+" places";},{yMax:1});
    host.appendChild(note("Holders are matched by normalised name, so a spelling variant of one person can look like a change, and lists that name no holder are left out. Only lists with at least "+MIN+" places and a previous list with at least "+MIN+" are compared."));
  }

  // ---- scatter plots (log axes) ----------------------
  const LOGT=[-.301,0,.477,1,1.477,2,2.477,3],LOGL=t=>{const v=Math.pow(10,t);return v<1?v.toFixed(1):fmt(v);};
  function scatter(host,title,cap,pts,o){
    const f=figure(title,cap);
    const fr=frame(o.h||380,o.xDom,o.yDom,{xTicks:o.xTicks,xLabels:o.xFmt,yTicks:o.yTicks,yFmt:o.yFmt,label:title,
      padR:20});
    (o.refs||[]).forEach(r=>{
      const x0=Math.max(o.xDom[0],o.yDom[0]-r.b),x1=Math.min(o.xDom[1],o.yDom[1]-r.b);
      fr.svg.appendChild(el("line",{x1:fr.x(x0),y1:fr.y(x0+r.b),x2:fr.x(x1),y2:fr.y(x1+r.b),
        stroke:cssv("--muted"),"stroke-dasharray":"4 3"}));
      fr.svg.appendChild(el("text",{x:fr.x(x1)-4,y:fr.y(x1+r.b)-5,"text-anchor":"end",class:"lbl"},r.label));});
    fr.svg.appendChild(el("text",{x:PAD.l+fr.iw/2,y:fr.h-2,"text-anchor":"middle",class:"lbl"},o.xLabel));
    fr.svg.appendChild(el("text",{transform:`translate(11 ${PAD.t+fr.ih/2}) rotate(-90)`,"text-anchor":"middle",class:"lbl"},o.yLabel));
    pts.forEach(p=>{
      const c=el("circle",{cx:fr.x(p.x),cy:fr.y(p.y),r:o.r||3.5,fill:p.col,"fill-opacity":.6,
        stroke:p.col,"stroke-width":.8});
      c.addEventListener("pointermove",ev=>showTip(p.tip,ev));
      c.addEventListener("click",ev=>showTip(p.tip,ev));
      c.addEventListener("pointerleave",hideTip);
      fr.svg.appendChild(c);});
    f.appendChild(fr.svg);
    f.appendChild(legend(ctyIds.map(c=>[ctyName(c),ctyCol(c)])));
    host.appendChild(f);}
  const maxLog=a=>Math.log10(Math.max(1,...a));

  // taxable against abandoned selišta, one dot per place and list
  function abandonScatter(host){
    const pts=[];let mx=1,ma=1,total=0;
    YEARS.forEach(y=>(DATA.burden[y]||[]).forEach(e=>{const p=byId[e[0]];if(!p)return;total++;
      if(!(e[1]>0&&e[2]>0))return;mx=Math.max(mx,e[1]);ma=Math.max(ma,e[2]);
      pts.push({x:Math.log10(e[1]),y:Math.log10(e[2]),col:ctyCol(p.cty),
        tip:`<b>${esc(p.name)}</b> · ${y}<br>${ctyName(p.cty)}<br>taxable ${fmt(e[1])} · abandoned ${fmt(e[2])}`});}));
    const lx=Math.min(0,...pts.map(p=>p.x))-.12,ly=Math.min(0,...pts.map(p=>p.y))-.12;
    scatter(host,"Taxable and abandoned selišta, place by place",
      `Each dot is one place in one list that records both taxable and abandoned <i>selišta</i> (${fmt(pts.length)} of ${fmt(total)} place-lists). Both axes are logarithmic.`,
      pts,{xDom:[lx,Math.log10(mx)+.15],yDom:[ly,Math.log10(ma)+.15],
        xTicks:LOGT.filter(t=>t>=lx&&t<=Math.log10(mx)+.1),
        yTicks:LOGT.filter(t=>t>=ly&&t<=Math.log10(ma)+.1),xFmt:LOGL,yFmt:LOGL,
        xLabel:"taxable selišta",yLabel:"abandoned selišta",
        refs:[{b:0,label:"as many abandoned as taxable"},{b:-1,label:"abandoned = 10% of taxable"}]});
    host.appendChild(note("Most place-lists record no abandoned selišta at all and are not shown, so this says nothing about places without a recorded abandonment."));}

  // 1553: the dica beside the dimnica
  function hearthsScatter(host){
    const H=DATA.hearths||{},pts=[];let lo=0,hi=0;
    Object.keys(H).forEach(id=>{const p=byId[id],h=H[id];if(!p||!(h[0]>0)||!(h[1]>0))return;
      lo=Math.min(lo,Math.log10(h[0]),Math.log10(h[1]));hi=Math.max(hi,Math.log10(h[0]),Math.log10(h[1]));
      pts.push({x:Math.log10(h[0]),y:Math.log10(h[1]),col:ctyCol(p.cty),
        tip:`<b>${esc(p.name)}</b><br>dica ${fmt(h[0])} selišta · dimnica ${fmt(h[1])} hearths`});});
    scatter(host,"1553: dica against dimnica",
      `The same ${pts.length} places in the two 1553 lists: <i>selišta</i> in the dica (land tax) against hearths in the dimnica (hearth tax). Both axes are logarithmic.`,
      pts,{xDom:[lo-.15,hi+.15],yDom:[lo-.15,hi+.15],xTicks:LOGT.filter(t=>t>=lo-.1&&t<=hi+.1),
        yTicks:LOGT.filter(t=>t>=lo-.1&&t<=hi+.1),xFmt:LOGL,yFmt:LOGL,h:420,
        xLabel:"dica: taxable selišta",yLabel:"dimnica: hearths",refs:[{b:0,label:"one hearth per selište"}]});
    host.appendChild(note("The dimnica list covers Zagreb county only, and the two units differ, so the points are not expected to fall on the line."));}

  // ---- place size, tax rate, concentration -----------------------------------
  // one line per county; val(county, year) returns a number or null
  function countyLines(host,title,cap,val,yFmt,o){
    o=o||{};
    const f=figure(title,cap);
    const ys=YEARS.filter(y=>ctyIds.some(c=>val(c,y)!=null));
    const mx=Math.max(...ctyIds.flatMap(c=>ys.map(y=>val(c,y)).filter(v=>v!=null)),1e-9);
    const fr=frame(280,xDomain(),o.yDom||[0,mx*1.08],{yFmt,label:title});
    ctyIds.forEach(c=>{
      const pts=ys.filter(y=>val(c,y)!=null).map(y=>({x:y,y:val(c,y),i:YEARS.indexOf(y)}));
      pts.forEach(p=>{p.next=true;});
      if(!pts.length)return;
      fr.svg.appendChild(el("path",{d:seriesPath(pts,fr.x,fr.y),fill:"none",stroke:ctyCol(c),
        "stroke-width":2,"stroke-linejoin":"round","stroke-dasharray":o.step?"":""}));
      pts.forEach(p=>fr.svg.appendChild(el("circle",{cx:fr.x(p.x),cy:fr.y(p.y),r:3,fill:ctyCol(c),
        stroke:cssv("--surface"),"stroke-width":1})));});
    noteMarks(fr);
    bands(fr,ys,y=>`<b>${y}</b>`+ctyIds.map(c=>val(c,y)!=null
      ?`<br><span style="color:${ctyCol(c)}">●</span> ${ctyName(c)}: ${yFmt(val(c,y))}${o.tipExtra?` <span class="m">${o.tipExtra(c,y)}</span>`:""}`
      :`<br><span class="m">${ctyName(c)}: —</span>`).join(""));
    f.appendChild(fr.svg);f.appendChild(legend(ctyIds.map(c=>[ctyName(c),ctyCol(c)])));
    host.appendChild(f);}
  const quant=(a,q)=>{const i=(a.length-1)*q,l=Math.floor(i),h=Math.ceil(i);return a[l]+(a[h]-a[l])*(i-l);};
  // taxable selišta of every place in each list, by county
  const sizes={};
  YEARS.forEach(y=>(DATA.burden[y]||[]).forEach(e=>{const p=byId[e[0]];if(!p||!(e[1]>0))return;
    ((sizes[y]=sizes[y]||{})[p.cty]=sizes[y][p.cty]||[]).push(e[1]);
    (sizes[y][0]=sizes[y][0]||[]).push(e[1]);}));
  Object.values(sizes).forEach(o=>Object.values(o).forEach(a=>a.sort((x,y)=>x-y)));
  function placeSize(host){
    const MINP=15;
    countyLines(host,"How big is a typical place?",
      "Median taxable <i>selišta</i> of a place in each county's list (places with no taxable selišta left out). Lists with fewer than "+MINP+" places in a county are left out.",
      (c,y)=>{const a=(sizes[y]||{})[c];return a&&a.length>=MINP?quant(a,.5):null;},
      v=>(+v.toFixed(1)).toString(),{tipExtra:(c,y)=>"of "+sizes[y][c].length+" places"});
    // all counties together: the spread
    const ys=YEARS.filter(y=>(sizes[y]||{})[0]&&sizes[y][0].length>=MINP);
    const f=figure("How the size of places is spread",
      "All four counties together: the middle half of places lies in the shaded band, the median is the solid line, and the dashed line is the size that 9 in 10 places stay below.");
    const mx=Math.max(...ys.map(y=>quant(sizes[y][0],.9)),1)*1.08;
    const fr=frame(280,xDomain(),[0,mx],{yFmt:v=>(+v.toFixed(1)).toString(),label:"Place size"});
    const q=(y,k)=>quant(sizes[y][0],k);
    const top=ys.map(y=>fr.x(y).toFixed(1)+","+fr.y(q(y,.75)).toFixed(1));
    const bot=ys.slice().reverse().map(y=>fr.x(y).toFixed(1)+","+fr.y(q(y,.25)).toFixed(1));
    fr.svg.appendChild(el("polygon",{points:top.concat(bot).join(" "),fill:cssv("--accent"),"fill-opacity":.18}));
    [[.9,"4 3"],[.5,""]].forEach(([k,dash])=>{
      const pts=ys.map(y=>({x:y,y:q(y,k),i:YEARS.indexOf(y)}));pts.forEach(p=>{p.next=true;});
      const path=el("path",{d:seriesPath(pts,fr.x,fr.y),fill:"none",stroke:cssv("--accent"),"stroke-width":2});
      if(dash)path.setAttribute("stroke-dasharray",dash);fr.svg.appendChild(path);});
    noteMarks(fr);
    bands(fr,ys,y=>`<b>${y}</b> · ${fmt(sizes[y][0].length)} places<br>median ${(+q(y,.5).toFixed(1))}`
      +`<br>middle half ${(+q(y,.25).toFixed(1))}–${(+q(y,.75).toFixed(1))}<br>90th percentile ${(+q(y,.9).toFixed(1))}`);
    f.appendChild(fr.svg);host.appendChild(f);
    host.appendChild(note("Lists cover different counties, so changes between years partly reflect which counties were listed."));}

  // the rate per selište (1 forint = 100 denars) and what it adds up to
  function rates(host){
    const R=DATA.rates||{},tr={};
    ctyIds.forEach(c=>{tr[c]={};(DATA.trends[c]||[]).forEach(r=>tr[c][r[0]]=r[1]);});
    const rate=(c,y)=>(R[y]||{})[c]!=null?R[y][c]:null;
    countyLines(host,"Tax rate per selište",
      "Rate in denars per <i>selište</i> (1 forint = 100 denars), where the list states it. The dica only; the 1553 dimnica is not included. Only "+Object.keys(R).length+" of the 23 lists state a rate.",
      rate,v=>fmt(v)+" d");
    countyLines(host,"What the rate adds up to",
      "Taxable <i>selišta</i> × rate, in forints. A rough measure of the levy as listed, for the lists that state a rate.",
      (c,y)=>rate(c,y)!=null&&tr[c][y]!=null?tr[c][y]*rate(c,y)/100:null,v=>fmt(v)+" fl",
      {tipExtra:(c,y)=>fmt(tr[c][y])+" selišta × "+fmt(rate(c,y))+" d"});
    host.appendChild(note("The rate is read from the rate columns as forints × 100 + denars. The sum is not a record of what was collected."));}

  // how the selišta are spread over holders
  function concentration(host){
    const C=DATA.conc||{},MINH=30;
    countyLines(host,"Do a few holders hold most of the land?",
      "Share of a county's taxable <i>selišta</i> held by the largest tenth of its holders (people and institutions named in the list). Lists with fewer than "+MINH+" named holders in a county are left out.",
      (c,y)=>{const a=(C[y]||{})[c];return a&&a[0]>=MINH?a[1]:null;},pct,{yDom:[0,1],
        tipExtra:(c,y)=>C[y][c][0]+" holders"});
    // Lorenz curves, all counties together
    const L=DATA.lorenz||{},pick=[1517,1553,1576,1596].filter(y=>L[y]);
    const cols=["#2a78d6","#1baf7a","#eda100","#d95926"];
    const f=figure("How land was shared out among holders",
      "Each curve ranks a list's holders from smallest to largest (across) and shows the share of the <i>selišta</i> the smaller ones held together (up). The further a curve bows below the dashed diagonal, the more the land sat with a few holders.");
    const fr=frame(360,[0,1],[0,1],{xTicks:[0,.2,.4,.6,.8,1],xLabels:pct,yFmt:pct,yTicks:[0,.2,.4,.6,.8,1],label:"Lorenz curves"});
    fr.svg.appendChild(el("line",{x1:fr.x(0),y1:fr.y(0),x2:fr.x(1),y2:fr.y(1),stroke:cssv("--muted"),"stroke-dasharray":"4 3"}));
    pick.forEach((y,k)=>{
      const pts=L[y].map((v,i)=>fr.x(i/20).toFixed(1)+" "+fr.y(v).toFixed(1));
      const path=el("path",{d:"M"+pts.join(" L"),fill:"none",stroke:cols[k],"stroke-width":2});
      path.addEventListener("pointermove",ev=>showTip(`<b>${y}</b><br>the smaller half of holders held ${pct(L[y][10])}`,ev));
      path.addEventListener("pointerleave",hideTip);fr.svg.appendChild(path);});
    fr.svg.appendChild(el("text",{x:PAD.l+fr.iw/2,y:fr.h-2,"text-anchor":"middle",class:"lbl"},"holders, smallest to largest"));
    f.appendChild(fr.svg);f.appendChild(legend(pick.map((y,k)=>[String(y),cols[k]])));
    host.appendChild(f);
    host.appendChild(note("Holders are matched by name, and many are listed by surname only, so two people of one name count as one holder. That overstates concentration. Institutions count as single holders."));}

  const RENDER={"c-trends":trends,"c-causes":causes,"c-holders":holders,"c-places":places,"c-turnover":turnover,"c-hearths":hearthsScatter};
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
    ["c-turnover","Turnover","Do the same places and the same people appear from one list to the next?"],
    ["c-hearths","1553 dica & dimnica","The two 1553 lists for the same places: selišta in the dica against hearths in the dimnica"],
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
