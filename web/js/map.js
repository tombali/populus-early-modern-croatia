(function(){
  "use strict";
  if(typeof DATA==="undefined"||!DATA)return;
  const $=id=>document.getElementById(id);
  const tip=$("tip");
  // local-dev-only: per-county marker shapes (see SHAPE below) only draw
  // when explicitly requested via ?debug; production always uses circles.
  const DEBUG=new URLSearchParams(location.search).has("debug");
  const TIER=[{k:"good",label:"Highly confident location"},
              {k:"warn",label:"Approximate (uncertain / fuzzy)"},
              {k:"crit",label:"Not yet processed / unidentifiable"}];
  const cssv=n=>getComputedStyle(document.documentElement)
                  .getPropertyValue(n).trim();
  const isDark=()=>document.documentElement.getAttribute("data-theme")==="dark"
      || (!document.documentElement.getAttribute("data-theme")
          && matchMedia("(prefers-color-scheme: dark)").matches);

  const byId={}; DATA.places.forEach(p=>byId[p[0]]={
    id:p[0],name:p[1],modern:p[2],cty:p[3],lat:p[4],lon:p[5],tier:p[6]});

  // ---- geographic projection (equirectangular) ------------------------
  let latMin=99,latMax=-99,lonMin=999,lonMax=-999;
  const grow=(lo,la)=>{latMin=Math.min(latMin,la);latMax=Math.max(latMax,la);
    lonMin=Math.min(lonMin,lo);lonMax=Math.max(lonMax,lo);};
  DATA.places.forEach(p=>grow(p[5],p[4]));
  // Frame by the core county mosaic only — Međimurje / Požega-Slavonia are
  // drawn for context but must not push the initial view past current edges.
  const NO_FRAME=new Set(["Međimurska županija","Požeško-slavonska županija"]);
  (DATA.geo.counties||[]).forEach(c=>{
    if(NO_FRAME.has(c.name))return;
    c.rings.forEach(r=>r.forEach(q=>grow(q[0],q[1])));
  });
  const pad=.05*(latMax-latMin);
  latMin-=pad;latMax+=pad;lonMin-=pad;lonMax+=pad;
  const midLat=(latMin+latMax)/2, kx=Math.cos(midLat*Math.PI/180);
  const geoW=(lonMax-lonMin)*kx, geoH=(latMax-latMin);
  const MW=1000, MH=Math.round(MW*geoH/geoW);
  const mapSvg=$("map");
  mapSvg.setAttribute("viewBox",`0 0 ${MW} ${MH}`);
  const px=lon=>((lon-lonMin)*kx)/geoW*MW;
  const py=lat=>(latMax-lat)/geoH*MH;
  // The whole area the map can ever show (W, S, E, N). The terrain image, the
  // modern borders and the rivers all cover it (web/fetch_terrain.py EXTENT,
  // web/fetch_geo.py WORLD); the view never leaves it.
  const WORLD=[13.0,44.2,20.4,47.5];
  const WB={x0:px(WORLD[0]),x1:px(WORLD[2]),y0:py(WORLD[3]),y1:py(WORLD[1])};

  // ---- scale bar ---------------------------------------------------------
  // geoW/MW is "kx-adjusted" degrees per viewBox unit; that adjustment (kx =
  // cos(midLat)) is exactly what makes 1 unit of longitude-at-this-latitude
  // equal 1 unit of latitude in real distance, so both axes share one
  // km-per-viewBox-unit constant (111.32 km/degree, the standard average).
  const KM_PER_DEG=111.32;
  const kmPerUnit=(geoW/MW)*KM_PER_DEG;
  const NICE=[1,2,5];
  function niceDistance(km){
    if(km<=0)return 0;
    const mag=Math.pow(10,Math.floor(Math.log10(km)));
    let best=mag,bestDiff=Infinity;
    for(const mult of [...NICE,10]){
      const cand=mult*mag, diff=Math.abs(cand-km);
      if(diff<bestDiff){bestDiff=diff;best=cand;}
    }
    return best;
  }
  const scaleBar=$("scale-bar"), scaleLabel=$("scale-label");
  function updateScale(){
    if(!scaleBar)return;
    const rectW=mapSvg.getBoundingClientRect().width||MW;
    const kmPerPx=(vb.w*kmPerUnit)/rectW;
    if(!isFinite(kmPerPx)||kmPerPx<=0)return;
    const niceKm=niceDistance(90*kmPerPx);   // target ≈90px-wide bar
    scaleBar.style.width=Math.max(2,niceKm/kmPerPx)+"px";
    scaleLabel.textContent=niceKm>=1?`${niceKm} km`:`${Math.round(niceKm*1000)} m`;
  }
  addEventListener("resize",updateScale);

  // ---- pan / zoom (viewBox) --------------------------------------------
  // vb0 = the most zoomed-out view: the counties' frame, widened (or heightened)
  // to the map box's shape, and shrunk if that would reach past WORLD. The
  // viewBox always has the box's shape, and panning stays inside vb0, so no
  // empty space beyond the terrain and borders can ever come into view.
  function computeVB0(){
    const r=mapSvg.getBoundingClientRect();
    const ar=(r.height||MH)/(r.width||MW);
    let w=MW,h=MH;
    if(h/w<ar)h=w*ar;else w=h/ar;
    const f=Math.min(1,(WB.x1-WB.x0)/w,(WB.y1-WB.y0)/h); w*=f; h*=f;
    const x=Math.min(Math.max(MW/2-w/2,WB.x0),WB.x1-w);
    const y=Math.min(Math.max(MH/2-h/2,WB.y0),WB.y1-h);
    return {x,y,w,h};
  }
  let vb0=computeVB0();
  let vb={...vb0};
  const MIN_Z=1, MAX_Z=32;
  function clampVB(){
    vb.x=Math.min(Math.max(vb.x,vb0.x),vb0.x+vb0.w-vb.w);
    vb.y=Math.min(Math.max(vb.y,vb0.y),vb0.y+vb0.h-vb.h);}
  function applyVB(){
    clampVB();
    mapSvg.setAttribute("viewBox",`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    updateScale();}
  addEventListener("resize",()=>{
    // keep the centre and zoom level, in the box's new shape
    const cx=vb.x+vb.w/2, cy=vb.y+vb.h/2, z=vb0.w/vb.w;
    vb0=computeVB0();
    vb.w=vb0.w/z; vb.h=vb0.h/z; vb.x=cx-vb.w/2; vb.y=cy-vb.h/2;
    applyVB();
    if(typeof drawMarkers==="function")drawMarkers();});
  function zoomAt(factor,cx,cy){
    const nx=vb.x+cx*vb.w, ny=vb.y+cy*vb.h;
    const nw=Math.min(Math.max(vb.w/factor,vb0.w/MAX_Z),vb0.w/MIN_Z);
    const nh=nw*vb0.h/vb0.w;
    vb.x=nx-cx*nw; vb.y=ny-cy*nh; vb.w=nw; vb.h=nh; applyVB();
    if(typeof closePopup==="function")closePopup();
    if(typeof drawMarkers==="function")drawMarkers();}   // keep marker size constant
  function resetView(){vb={...vb0};applyVB();
    if(typeof closePopup==="function")closePopup();
    if(typeof drawMarkers==="function")drawMarkers();}
  applyVB();
  mapSvg.addEventListener("wheel",ev=>{
    ev.preventDefault();
    const r=mapSvg.getBoundingClientRect();
    zoomAt(ev.deltaY<0?1.18:1/1.18,
      (ev.clientX-r.left)/r.width,(ev.clientY-r.top)/r.height);},
    {passive:false});
  let drag=null;
  mapSvg.addEventListener("pointerdown",ev=>{
    if(ev.button!==0)return;
    const t=ev.target;
    if(t!==mapSvg&&t.tagName!=="path"&&t.tagName!=="text")return;
    if(typeof closePopup==="function")closePopup();   // background click dismisses popup
    drag={x:ev.clientX,y:ev.clientY,vb:{...vb}}; mapSvg.classList.add("dragging");
    mapSvg.setPointerCapture(ev.pointerId);});
  mapSvg.addEventListener("pointermove",ev=>{
    if(!drag)return;
    const r=mapSvg.getBoundingClientRect();
    vb.x=drag.vb.x-(ev.clientX-drag.x)/r.width*drag.vb.w;
    vb.y=drag.vb.y-(ev.clientY-drag.y)/r.height*drag.vb.h;
    applyVB();});
  const endDrag=ev=>{
    if(!drag)return;
    drag=null; mapSvg.classList.remove("dragging");
    try{mapSvg.releasePointerCapture(ev.pointerId);}catch(_){}};
  mapSvg.addEventListener("pointerup",endDrag);
  mapSvg.addEventListener("pointercancel",endDrag);
  $("zoom-in").onclick=()=>zoomAt(1.4,.5,.5);
  $("zoom-out").onclick=()=>zoomAt(1/1.4,.5,.5);
  $("zoom-reset").onclick=resetView;

  const hiddenCounties=new Set();

  // ---- views: "selista" (taxable selišta, circles) or "status" (why selišta
  // were abandoned, one glyph per cause) -------------------------------------
  let view=location.hash==="#status"?"status":"selista";
  const CATS=["b","t","d","s","x"];
  const CAT_LABEL={b:"Burned",t:"Turks / enemy",d:"Deaths",s:"Deserted",
    x:"Abandoned, no cause given"};
  const catColor=c=>({b:"#e8590c",t:"#a35bd1",d:cssv("--ink"),s:"#b08a4a",
    x:cssv("--muted")})[c];
  function glyphMarkup(c){
    const C=catColor(c);
    return {
      b:`<path fill="${C}" d="M0,-1 C.25,-.55 .85,-.2 .75,.4 C.65,.9 .25,1 0,1 C-.35,1 -.85,.8 -.75,.25 C-.7,-.1 -.35,-.2 -.3,-.65 C-.1,-.5 0,-.75 0,-1Z"/>`,
      t:`<g fill="none" stroke="${C}" stroke-width=".26" stroke-linecap="round"><path d="M-.85,.85 Q-.1,-.1 .85,-.85"/><path d="M.85,.85 Q.1,-.1 -.85,-.85"/><path d="M-.9,.4 L-.4,.9"/><path d="M.9,.4 L.4,.9"/></g>`,
      d:`<path fill="${C}" d="M-.2,-1 h.4 v.6 h.6 v.4 h-.6 v1 h-.4 v-1 h-.6 v-.4 h.6z"/>`,
      s:`<g fill="none" stroke="${C}" stroke-width=".24" stroke-linejoin="round"><path d="M-.9,-.05 L0,-.9 L.9,-.05"/><path d="M-.65,.1 V.9 H-.15 M.15,.9 H.65 V.1"/></g>`,
      x:`<path fill="none" stroke="${C}" stroke-width=".28" stroke-linecap="round" d="M-.7,-.7 L.7,.7 M.7,-.7 L-.7,.7"/>`
    }[c];
  }
  const glyphSvg=c=>`<svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">${glyphMarkup(c)}</svg>`;
  // rows for the current view: {p, tax, ab, cats?}
  const rowsOf=year=>{
    if(view==="selista")
      return (DATA.burden[year]||[]).map(e=>({p:byId[e[0]],tax:e[1],ab:e[2]}));
    const tax={}; (DATA.burden[year]||[]).forEach(e=>tax[e[0]]=e[1]);
    return (DATA.status[year]||[]).map(e=>({p:byId[e[0]],tax:tax[e[0]]||0,
      ab:e[1]||0,cats:e[2]}));
  };

  // ---- map size scale --------------------------------------------------
  let maxTax=1;
  Object.values(DATA.burden).forEach(a=>a.forEach(e=>maxTax=Math.max(maxTax,e[1])));
  // Marker radius by tax. Tax is clamped to a floor of 5 for sizing, so every
  // place with ≤5 selišta gets the same (5-selišta) size — the tiny 1–2 selišta
  // places are then as visible as a 5. Above 5 the size scales with √tax.
  // msizeMult is the user-controlled 1x–2x slider; rOf (used everywhere,
  // including cluster-spread math) always reflects the current setting.
  const SIZE_FLOOR=5;
  let msizeMult=1;
  const rBase=t=>1.8+16*Math.sqrt(Math.max(t,SIZE_FLOOR))/Math.sqrt(maxTax);
  const rOf=t=>rBase(t)*msizeMult;
  // status glyphs are sized by the number of abandoned selišta
  const sBase=n=>5+1.5*Math.sqrt(Math.min(n,80));
  const radBase=r=>view==="status"?sBase(r.ab):rBase(r.tax);
  const rad=r=>radBase(r)*msizeMult;
  // place-name labels above markers: off by default, toggled by #labels-toggle.
  // Font size is *sc (like marker radii) so labels stay a constant screen size
  // at every zoom instead of growing with the viewBox magnification.
  // The marker-size slider scales them too, by sqrt(msizeMult): gentler.
  let showLabels=false;
  // shaded relief layer (web/img/terrain.png, covering WORLD); off by
  // default, toggled by #terrain-toggle
  let showTerrain=false;
  // modern country and county borders; on by default, toggled by
  // #borders-toggle (the coastline and rivers always show)
  let showBorders=true;
  const LABEL_SIZE=11;

  const SVGNS="http://www.w3.org/2000/svg";
  const el=(n,a)=>{const e=document.createElementNS(SVGNS,n);
    for(const k in a)e.setAttribute(k,a[k]);return e;};

  // shape encodes county (colour is reserved for confidence tier)
  const SHAPE={4:"circle",1:"square",2:"triangle",3:"diamond"};
  const SHAPEGLYPH={4:"●",1:"■",2:"▲",3:"◆"};
  function marker(cty,x,y,r,fill,op){
    // vector-effect keeps the separating outline a constant ~0.7 SCREEN px at
    // every zoom. Without it the stroke (in viewBox units) grows with the zoom
    // and, being the background colour, paints over the marker at deep zoom —
    // making markers vanish on the last zoom levels.
    const a={class:"marker",fill,"fill-opacity":op,stroke:cssv("--surface"),
             "stroke-width":.7,"vector-effect":"non-scaling-stroke"};
    const s=DEBUG?SHAPE[cty]:"circle";
    if(s==="square"){const h=r*.85;
      return el("rect",Object.assign({x:x-h,y:y-h,width:2*h,height:2*h,rx:1},a));}
    if(s==="diamond"){const h=r*.92;
      return el("rect",Object.assign({x:x-h,y:y-h,width:2*h,height:2*h,rx:1,
        transform:`rotate(45 ${x} ${y})`},a));}
    if(s==="triangle"){const R=r*1.3;
      return el("polygon",Object.assign({points:
        `${x},${y-R} ${x+R*.866},${y+R*.5} ${x-R*.866},${y+R*.5}`},a));}
    return el("circle",Object.assign({cx:x,cy:y,r},a));
  }
  // status glyph: a disc ringed in the confidence-tier colour, the main cause
  // inside, and a small badge for a second cause
  function glyphMarker(cats,x,y,r,tierCol,op){
    const g=el("g",{class:"marker glyph",opacity:op});
    g.appendChild(el("circle",{cx:x,cy:y,r,fill:cssv("--surface"),stroke:tierCol,
      "stroke-width":2,"vector-effect":"non-scaling-stroke"}));
    const put=(c,cx,cy,k)=>{const q=el("g",{transform:
      `translate(${cx} ${cy}) scale(${k})`});q.innerHTML=glyphMarkup(c);g.appendChild(q);};
    put(cats[0],x,y,r*.66);
    if(cats[1]){
      g.appendChild(el("circle",{cx:x+r*.72,cy:y+r*.72,r:r*.42,
        fill:cssv("--surface"),stroke:tierCol,"stroke-width":1,
        "vector-effect":"non-scaling-stroke"}));
      put(cats[1],x+r*.72,y+r*.72,r*.28);}
    return g;
  }
  function showTip(html,ev){tip.innerHTML=html;tip.style.opacity=1;
    const x=ev.clientX,y=ev.clientY,w=tip.offsetWidth,h=tip.offsetHeight;
    tip.style.left=Math.min(x+14,innerWidth-w-8)+"px";
    tip.style.top=Math.max(y-h-12,8)+"px";}
  const hideTip=()=>tip.style.opacity=0;
  const fmt=n=>Math.round(n).toLocaleString("en");

  // ---- click popup (persistent location details) -----------------------
  const pop=document.createElement("div");
  pop.className="popup"; pop.setAttribute("role","dialog"); pop.hidden=true;
  document.body.appendChild(pop);
  function closePopup(){pop.hidden=true;}
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  // A marker may stand for several places pinned at exactly the same
  // coordinates (e.g. a parish priest's holding listed apart from the estate,
  // upper/lower parts of a village, or old villages now one place): they are
  // drawn as ONE marker sized by their sum, and the popup lists each of them.
  const multi=r=>r.members&&r.members.length>1;
  function titleOf(r){
    if(!multi(r))return r.p.name;
    const n=r.members.map(m=>m.p.name);
    return n.length<=3?n.join(" · "):`${n[0]} and ${n.length-1} more`;
  }
  const sharedModern=r=>!multi(r)?r.p.modern
    :(new Set(r.members.map(m=>m.p.modern)).size===1?r.p.modern:"");
  function popupHtml(r,tier,year){
    const p=r.p, notes=(DATA.notes||{})[year]||{};
    const det=(DATA.detail||{})[year]||{};
    const mods=sharedModern(r);
    const loc=p.tier===2
      ? `<div class="pc">No coordinates — placed near the county town</div>`
      : `<div class="pc">Coordinates ${(+p.lat).toFixed(4)}, ${(+p.lon).toFixed(4)}</div>`;
    const mem=multi(r)?r.members:[r];
    const noteHtml=mem.filter(m=>notes[m.p.id]).map(m=>`<div class="pn">`
      +(multi(r)?`<b>${esc(m.p.name)}:</b> `:"")+`${esc(notes[m.p.id])}</div>`).join("");
    const list=!multi(r)?"":`<div class="ps"><div class="ps-h">${r.members.length} entries at this spot</div>`
      +r.members.map(m=>{const h=(det[m.p.id]||{}).h;
        return `<div class="ps-r"><span>${esc(m.p.name)}`
        +(!mods&&m.p.modern?` <span class="ps-m">= ${esc(m.p.modern)}</span>`:"")
        +(h?`<span class="ps-h2">${esc(h)}</span>`:"")
        +`</span><b>${fmt(m.tax)}</b></div>`;}).join("")+`</div>`;
    // why selišta were abandoned: the list's own (Latin) words + a gloss
    const st=mem.flatMap(m=>((det[m.p.id]||{}).s||[]).map(x=>[m,...x]));
    const stHtml=!st.length?"":`<div class="pa"><div class="ps-h">Abandoned, as the list records it</div>`
      +st.map(([m,t,g,n])=>`<div class="ps-r"><span>`
        +(multi(r)?`${esc(m.p.name)}: `:"")+`<i>${esc(t)}</i>`
        +(g?`<span class="ps-h2">${esc(g)}</span>`:"")
        +`</span><b>${n?fmt(n):""}</b></div>`).join("")+`</div>`;
    const cz=!r.cats?"":`<div class="pr">`+r.cats.map(c=>
      `<span class="glyph-key">${glyphSvg(c)}${CAT_LABEL[c]}</span>`).join(" ")+`</div>`;
    return `<button class="popup-x" type="button" aria-label="Close">×</button>`
      +`<div class="pt">${esc(titleOf(r))}</div>`
      +(mods?`<div class="pm">= ${mods}</div>`:"")
      +`<div class="pr">${DATA.counties[p.cty].name} county · ${year}</div>`
      +`<div class="pr">Taxable <b>${fmt(r.tax)}</b> selišta`
        +(r.ab>0?` · abandoned <b>${fmt(r.ab)}</b>`:"")+`</div>`
      +cz+list+stHtml+loc
      +`<div class="pc"><span class="dot" style="background:var(--${TIER[tier].k})">`
      +`</span>${TIER[tier].label}</div>`
      +noteHtml;
  }
  function showPopup(r,tier,year,ev){
    pop.innerHTML=popupHtml(r,tier,year);
    pop.hidden=false; hideTip();
    const w=pop.offsetWidth,h=pop.offsetHeight;
    let x=ev.clientX+14, y=ev.clientY-h/2;
    x=Math.min(Math.max(x,8),innerWidth-w-8);
    y=Math.min(Math.max(y,8),innerHeight-h-8);
    pop.style.left=x+"px"; pop.style.top=y+"px";
    pop.querySelector(".popup-x").onclick=closePopup;
  }
  addEventListener("keydown",e=>{if(e.key==="Escape")closePopup();});

  // ---- duplicate-coordinate spread (visual only; lat/lon unchanged) ------
  const GOLDEN=Math.PI*(3-Math.sqrt(5));
  const coordKey=p=>`${p.lat},${p.lon}`;

  function buildClusterLayout(all){
    const groups=new Map();
    all.forEach(r=>{
      const k=coordKey(r.p);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(r);
    });
    const layout=new Map();
    groups.forEach(members=>{
      if(members.length<=1)return;
      members.sort((a,b)=>a.p.id-b.p.id);
      // rBase (NOT rOf) on purpose: cluster-spread positions must stay fixed
      // regardless of the marker-size slider, so it only changes size, never
      // where a marker sits.
      const maxR=Math.max(...members.map(radBase));
      const baseSep=maxR*.55, step=maxR*.35, n=members.length;
      const raw=members.map((_,i)=>{
        const rad=baseSep+step*Math.sqrt(i), ang=i*GOLDEN;
        return[rad*Math.cos(ang),rad*Math.sin(ang)];});
      const cx=raw.reduce((s,o)=>s+o[0],0)/n, cy=raw.reduce((s,o)=>s+o[1],0)/n;
      members.forEach((m,i)=>layout.set(m.p.id,{dx:raw[i][0]-cx,dy:raw[i][1]-cy}));
    });
    return layout;
  }
  function visPos(r,layout){
    const bx=px(r.p.lon), by=py(r.p.lat);
    const off=layout.get(r.p.id);
    return off?{x:bx+off.dx,y:by+off.dy}:{x:bx,y:by};
  }
  function tipHtml(r,tier,year){
    const mods=sharedModern(r);
    return `<b>${esc(titleOf(r))}</b>`+(mods?` <span class="m">= ${mods}</span>`:"")
      +`<br>${DATA.counties[r.p.cty].name} county · ${year}`
      +`<br>taxable <b>${fmt(r.tax)}</b> selišta`
      +(r.ab>0?` · abandoned ${fmt(r.ab)}`:"")
      +(r.cats?`<br>`+r.cats.map(c=>CAT_LABEL[c]).join(", "):"")
      +`<br><span class="m">${TIER[tier].label}</span>`;
  }

  // ---- MAP -------------------------------------------------------------
  const ringPath=r=>r.map((q,i)=>(i?"L":"M")+px(q[0]).toFixed(1)+" "
    +py(q[1]).toFixed(1)).join(" ")+"Z";
  const linePath=r=>r.map((q,i)=>(i?"L":"M")+px(q[0]).toFixed(1)+" "
    +py(q[1]).toFixed(1)).join(" ");
  function drawMap(year){
    if(typeof closePopup==="function")closePopup();
    const svg=mapSvg; svg.textContent="";
    // shaded relief (web/fetch_terrain.py) at the bottom, then county borders
    // (context), then rivers, then everything else on top. The image is a
    // plain lon/lat grid, so its corners alone place it in this projection.
    if(showTerrain){const T=WORLD;
      svg.appendChild(el("image",{href:"img/terrain.png?v=2",class:"terrain",
        x:px(T[0]),y:py(T[3]),width:px(T[2])-px(T[0]),height:py(T[1])-py(T[3]),
        preserveAspectRatio:"none"}));}
    // modern county and country borders (context), then rivers
    const B=DATA.geo.borders;
    (DATA.geo.coast||[]).forEach(l=>
      svg.appendChild(el("path",{d:linePath(l),class:"coast"})));
    if(!showBorders){}
    else if(B){
      B.counties.forEach(c=>c.lines.forEach(l=>
        svg.appendChild(el("path",{d:linePath(l),class:"border"}))));
      B.countries.forEach(c=>c.lines.forEach(l=>
        svg.appendChild(el("path",{d:linePath(l),class:"country"}))));
    }else(DATA.geo.counties||[]).forEach(c=>
      c.rings.forEach(r=>svg.appendChild(el("path",{d:ringPath(r),class:"border"}))));
    (DATA.geo.rivers||[]).forEach(rv=>rv.lines.forEach(l=>
      svg.appendChild(el("path",{d:linePath(l),class:rv.minor?"river minor":"river"}))));
    // markers go in their own <g> so a zoom can resize them (keeping their
    // on-screen size constant) without rebuilding the static borders/rivers.
    curYear=year;
    mapLegend();
    updateCountyToggles(year);
    const yn=$("year-note"), ynt=(DATA.yearNotes||{})[year];
    yn.hidden=!ynt; yn.innerHTML=ynt?`<b>${year}:</b> ${esc(ynt)}`:"";
    markersG=el("g",{}); svg.appendChild(markersG);
    drawMarkers();
  }
  // Markers keep a CONSTANT on-screen size at every zoom: the map (borders,
  // rivers, spacing) grows as you zoom, but a marker's radius is scaled by
  // vb.w/vb0.w (= 1/zoom), which cancels the SVG's viewBox magnification, so each
  // marker stays exactly the pixel size it has when fully zoomed out.
  let curYear=null, markersG=null;
  function drawMarkers(){
    if(!markersG||curYear==null)return;
    markersG.textContent="";
    const sc=vb.w/vb0.w;   // 1 at zoom-out, shrinks with zoom to hold screen size
    // fallback (red) cloud behind, then yellow, then confident green on top;
    // within a tier largest first so small ones stay clickable.
    const raw=rowsOf(curYear).filter(r=>r.p&&!hiddenCounties.has(r.p.cty));
    // merge places of one tier pinned at exactly the same coordinates
    const groups=new Map(), all=[];
    raw.forEach(r=>{
      if(r.p.tier===2){all.push(r);return;}
      const k=coordKey(r.p)+"|"+r.p.tier;
      let g=groups.get(k);
      if(!g){g={p:r.p,tax:0,ab:0,members:[],cats:r.cats?[]:undefined};
        groups.set(k,g);all.push(g);}
      g.members.push(r); g.tax+=r.tax; g.ab+=r.ab;
      if(r.cats)r.cats.forEach(c=>{if(!g.cats.includes(c))g.cats.push(c);});});
    groups.forEach(g=>{g.members.sort((a,b)=>b.tax-a.tax);g.p=g.members[0].p;
      if(g.cats)g.cats.sort((a,b)=>CATS.indexOf(a)-CATS.indexOf(b));});
    all.forEach(r=>{if(r.cats&&r.p.tier===2)r.cats=r.cats.slice();});
    const layout=buildClusterLayout(all);
    const opac=[.82,.82,.5];
    [2,1,0].forEach(tier=>{
      all.filter(r=>r.p.tier===tier).sort((a,b)=>radBase(b)-radBase(a)).forEach(r=>{
        const v=visPos(r,layout);
        const c=view==="status"
          ? glyphMarker(r.cats,v.x,v.y,rad(r)*sc,cssv("--"+TIER[tier].k),tier===2?.6:1)
          : marker(r.p.cty,v.x,v.y,rOf(r.tax)*sc,
              cssv("--"+TIER[tier].k),opac[tier]);
        c.addEventListener("pointerenter",ev=>showTip(tipHtml(r,tier,curYear),ev));
        c.addEventListener("pointermove",ev=>showTip(tip.innerHTML,ev));
        c.addEventListener("pointerleave",hideTip);
        c.addEventListener("click",ev=>{ev.stopPropagation();
          showPopup(r,tier,curYear,ev);});
        markersG.appendChild(c);
        if(showLabels){
          const t=el("text",{x:v.x,y:v.y-rad(r)*sc-3*sc,
            class:"place-label","text-anchor":"middle",
            "font-size":(LABEL_SIZE*Math.sqrt(msizeMult)*sc).toFixed(2)});
          t.textContent=titleOf(r);
          markersG.appendChild(t);
        }});});
  }
  function mapLegend(){
    // counts are for the active year only
    const rows=curYear==null?[]:rowsOf(curYear).filter(r=>r.p);
    const tc=[0,1,2].map(t=>rows.filter(r=>r.p.tier===t).length);
    const sc={};CATS.forEach(c=>sc[c]=rows.filter(r=>r.cats&&r.cats.includes(c)).length);
    const shapes=[4,1,2,3].map(c=>
      `<span style="color:var(--ink2)">${SHAPEGLYPH[c]}</span>&nbsp;${DATA.counties[c].name}`)
      .join("&nbsp;&nbsp;");
    // shape glyphs are only accurate when DEBUG draws per-county shapes;
    // otherwise every marker is a circle, so the county key is dropped.
    if(view==="status"){
      $("map-legend").innerHTML=CATS.map(c=>
        `<span class="item glyph-key">${glyphSvg(c)}${CAT_LABEL[c]} `
        +`<span class="m">(${sc[c]})</span></span>`).join("")
        +TIER.map(t=>`<span class="item"><span class="dot" style="background:var(--${t.k})"></span>`
        +`<span class="m">${t.label}</span></span>`).join("")
        +`<span class="item"><span class="m">size = abandoned selišta</span></span>`;
      return;}
    $("map-legend").innerHTML=
      (DEBUG?`<span class="item"><span class="m">County:</span> ${shapes}</span>`:"")
      +TIER.map((t,i)=>
        `<span class="item"><span class="dot" style="background:var(--${t.k})"></span>`
        +`${t.label} <span class="m">(${tc[i]})</span></span>`).join("")
      +`<span class="item"><span class="dot" style="width:8px;height:8px"></span>`
      +`<span class="dot" style="width:18px;height:18px"></span>`
      +`<span class="m">smaller → larger tax base</span></span>`;
  }

  // ---- controls --------------------------------------------------------
  function sync(){drawMap(cur());}
  let yearsList=DATA.years;
  const cur=()=>yearsList[+$("slider").value];
  $("theme").onclick=()=>{const d=!isDark();
    document.documentElement.setAttribute("data-theme",d?"dark":"light");
    $("theme").textContent=d?"Light":"Dark";sync();};

  // ---- marker size slider (1x–2x) -----------------------------------------
  const msizeSlider=$("msize");
  if(msizeSlider)msizeSlider.oninput=()=>{
    msizeMult=+msizeSlider.value;
    if(typeof drawMarkers==="function")drawMarkers();   // radius reads msizeMult live
  };

  // ---- borders toggle (on by default) ----------------------------------------
  const bordersToggle=$("borders-toggle");
  if(bordersToggle)bordersToggle.onchange=()=>{
    showBorders=bordersToggle.checked; sync();};

  // ---- terrain toggle (off by default; the image loads on first use) -------
  const terrainToggle=$("terrain-toggle");
  if(terrainToggle)terrainToggle.onchange=()=>{
    showTerrain=terrainToggle.checked; sync();};

  // ---- place-label toggle -------------------------------------------------
  const labelsToggle=$("labels-toggle");
  if(labelsToggle)labelsToggle.onchange=()=>{
    showLabels=labelsToggle.checked;
    if(typeof drawMarkers==="function")drawMarkers();
  };

  // ---- per-county visibility panel --------------------------------------
  const layerPanel=$("layer-panel");
  const countyOrder=[4,1,2,3].filter(id=>DATA.counties[id]);
  layerPanel.innerHTML=countyOrder.map(id=>
    `<label class="row"><input type="checkbox" data-id="${id}" checked>`
    +`${DATA.counties[id].name}</label>`
  ).join("");
  layerPanel.querySelectorAll("input[data-id]").forEach(b=>
    b.addEventListener("change",()=>{
      const id=+b.dataset.id;
      if(b.checked)hiddenCounties.delete(id);else hiddenCounties.add(id);
      sync();
    }));

  // a county with no entries in the selected year: its toggle is greyed out
  // and disabled (its checked state is kept for the years that do have data)
  function updateCountyToggles(year){
    const has=new Set(rowsOf(year).map(r=>r.p&&r.p.cty));
    layerPanel.querySelectorAll("input[data-id]").forEach(b=>{
      const off=!has.has(+b.dataset.id);
      b.disabled=off;
      b.parentElement.classList.toggle("off",off);
      b.parentElement.title=off?`No list for this county in ${year}`:"";
    });
  }

  // slider + play. Rebuilt when the tab changes: each view has its own years.
  const sl=$("slider");
  const yearMarks=[];
  const yearsBox=$("slider-years");
  function buildSlider(target){
    yearsList=view==="status"?DATA.statusYears:DATA.years;
    const n=yearsList.length;
    sl.max=n-1;
    let best=0;
    yearsList.forEach((y,i)=>{if(Math.abs(y-target)<Math.abs(yearsList[best]-target))best=i;});
    sl.value=best;
    yearsBox.textContent=""; yearMarks.length=0;
    // Year ticks under the track (clickable). Thumb inset ~7px each side.
    yearsList.forEach((y,i)=>{
      const b=document.createElement("button");
      b.type="button"; b.textContent=y; b.title=String(y);
      b.style.left=n<=1?"50%":`calc(${i/(n-1)} * (100% - 14px) + 7px)`;
      b.onclick=()=>{sl.value=i;drawMap(cur());markYear();};
      yearsBox.appendChild(b); yearMarks.push(b);
    });
  }
  function markYear(){
    const i=+$("slider").value;
    yearMarks.forEach((b,j)=>b.setAttribute("aria-current",j===i?"true":"false"));
  }
  const onSlide=()=>{drawMap(cur());markYear();};
  sl.oninput=onSlide;
  let timer=null;
  $("play").onclick=()=>{
    if(timer){clearInterval(timer);timer=null;$("play").textContent="▶";return;}
    $("play").textContent="⏸";sync();
    timer=setInterval(()=>{
      sl.value=(+sl.value+1)%yearsList.length;onSlide();
      if(+sl.value===yearsList.length-1){clearInterval(timer);timer=null;
        $("play").textContent="▶";}},900);};

  // ---- tabs -----------------------------------------------------------------
  const SUB={selista:`Taxable <i>selišta</i> in Zagreb, Križevci, Varaždin and Virovitica counties by year`,
    status:`Why <i>selišta</i> were abandoned (burned, deserted, deaths, Turks) in the same four counties, by year`};
  function setView(v,first){
    view=v;
    $("tab-selista").setAttribute("aria-selected",v==="selista");
    $("tab-status").setAttribute("aria-selected",v==="status");
    $("sub").innerHTML=SUB[v];
    closePopup();
    buildSlider(first?1507:curYear||1507);
    mapLegend(); sync(); markYear();
    if(!first)history.replaceState(null,"",v==="status"?"#status":location.pathname+location.search);
  }
  $("tab-selista").onclick=()=>setView("selista");
  $("tab-status").onclick=()=>setView("status");
  setView(view,true);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",sync);
})();
