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
    if(typeof drawMarkers==="function")drawMarkers();}   // keep marker size constant
  function resetView(){vb={...vb0};applyVB();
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
    if(ev.button!==0||ev.pointerType==="touch")return;   // touch: see below
    const t=ev.target;
    if(t.closest&&t.closest(".marker"))return;   // a marker glyph is a <path> too: let it take the click
    if(t!==mapSvg&&t.tagName!=="path"&&t.tagName!=="text")return;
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
  // ---- touch: one finger pans (also from a marker), two pinch to zoom -----
  // A finger that has not moved stays a tap, so markers still open their popup.
  const SLOP=8, fingers=new Map();
  let pan=null, pinch=null, moved=false, frame=0;
  const twoFingers=()=>{const [a,b]=[...fingers.values()];
    return {d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2};};
  const grab=id=>{try{mapSvg.setPointerCapture(id);}catch(_){}};
  mapSvg.addEventListener("pointerdown",ev=>{
    if(ev.pointerType!=="touch")return;
    if(ev.isPrimary){fingers.clear();moved=false;pinch=null;}
    fingers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    if(fingers.size===1){
      pan={x:ev.clientX,y:ev.clientY,vb:{...vb}};
    }else if(fingers.size===2){
      pan=null; moved=true; pinch={...twoFingers(),vb:{...vb}};
      fingers.forEach((_,id)=>grab(id));
    }});
  mapSvg.addEventListener("pointermove",ev=>{
    const f=fingers.get(ev.pointerId); if(!f)return;
    f.x=ev.clientX; f.y=ev.clientY;
    const r=mapSvg.getBoundingClientRect();
    if(pinch){
      // the map point first between the fingers stays between them
      const n=twoFingers(), o=pinch.vb;
      const w=Math.min(Math.max(o.w*pinch.d/n.d,vb0.w/MAX_Z),vb0.w/MIN_Z);
      const h=w*vb0.h/vb0.w;
      vb={x:o.x+(pinch.x-r.left)/r.width*o.w-(n.x-r.left)/r.width*w,
          y:o.y+(pinch.y-r.top)/r.height*o.h-(n.y-r.top)/r.height*h,w,h};
      applyVB();
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;drawMarkers();});
    }else if(pan){
      const dx=ev.clientX-pan.x, dy=ev.clientY-pan.y;
      if(!moved){
        if(Math.hypot(dx,dy)<SLOP)return;
        moved=true; grab(ev.pointerId);}
      vb.x=pan.vb.x-dx/r.width*pan.vb.w;
      vb.y=pan.vb.y-dy/r.height*pan.vb.h;
      applyVB();}});
  const lift=ev=>{
    if(!fingers.delete(ev.pointerId))return;
    pinch=null; pan=null;
    if(fingers.size===1){const [f]=[...fingers.values()];   // pinch -> pan
      pan={x:f.x,y:f.y,vb:{...vb}};}};
  mapSvg.addEventListener("pointerup",lift);
  mapSvg.addEventListener("pointercancel",lift);
  // the tap that ends a pan or pinch must not open a popup
  mapSvg.addEventListener("click",ev=>{
    if(moved){moved=false;ev.stopPropagation();}},true);
  if(matchMedia("(pointer:coarse)").matches){
    const n=document.querySelector("#panel-map .note");
    n.innerHTML=n.innerHTML.replace("Scroll to zoom","Pinch to zoom");}
  $("zoom-in").onclick=()=>zoomAt(1.4,.5,.5);
  $("zoom-out").onclick=()=>zoomAt(1/1.4,.5,.5);
  $("zoom-reset").onclick=resetView;

  const hiddenCounties=new Set();


  // ---- views -------------------------------------------------------------------
  // Each tab is a view (see VIEWS below): which years it has, the rows it
  // draws, how a marker looks, its legend, and optional underlay / controls.
  let view="selista";
  const V=()=>VIEWS[view];
  const rowsOf=year=>V().rows(year);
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

  // ---- map size scale --------------------------------------------------
  let maxTax=1;
  Object.values(DATA.burden).forEach(a=>a.forEach(e=>maxTax=Math.max(maxTax,e[1])));
  // Marker radius by tax. Tax is clamped to a floor of 5 for sizing, so every
  // place with ≤5 selišta gets the same (5-selišta) size — the tiny 1–2 selišta
  // places are then as visible as a 5. Above 5 the size scales with √tax.
  // msizeMult is the user-controlled marker-size slider; rad (used everywhere,
  // including cluster-spread math) always reflects the current setting.
  const SIZE_FLOOR=5;
  let msizeMult=1;
  const rBase=t=>1.8+16*Math.sqrt(Math.max(t,SIZE_FLOOR))/Math.sqrt(maxTax);
  const rOf=t=>rBase(t)*msizeMult;
  const radBase=r=>V().rad(r);       // each view decides what size means
  const rad=r=>radBase(r)*msizeMult;
  // place-name labels above markers: off by default, toggled by #labels-toggle.
  // Font size is *sc (like marker radii) so labels stay a constant screen size
  // at every zoom instead of growing with the viewBox magnification.
  // The marker-size slider scales them too, by sqrt(msizeMult): gentler.
  let showLabels=false;
  // shaded relief layer (web/img/terrain.png, covering WORLD); on by
  // default, toggled by #terrain-toggle
  let showTerrain=true;
  // modern country and county borders; on by default, toggled by
  // #borders-toggle (the coastline and rivers always show)
  let showBorders=true;
  // location certainty: green / yellow / red by tier when on, the "good" green
  // for every place when off
  let showCert=true;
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
  // value-coloured marker for the data views: fill = the value, ring = the
  // location-confidence tier (green / yellow / red), as on the status view
  function dot(x,y,r,fill,tierCol,op){
    // with "Show certainty" off the edge takes the marker's own colour
    return el("circle",{class:"marker",cx:x,cy:y,r,fill,"fill-opacity":op,
      stroke:showCert?tierCol:fill,"stroke-width":1.1,"vector-effect":"non-scaling-stroke"});
  }
  function dashRing(x,y,r,col){
    return el("circle",{cx:x,cy:y,r,fill:"none",stroke:col,"stroke-width":1.4,
      "stroke-dasharray":"3 2","vector-effect":"non-scaling-stroke",
      "pointer-events":"none"});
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
  function showTip(html,ev){
    if(ev.pointerType==="touch")return;   // a tap opens the popup instead
    tip.innerHTML=html;tip.style.opacity=1;
    const x=ev.clientX,y=ev.clientY,w=tip.offsetWidth,h=tip.offsetHeight;
    tip.style.left=Math.min(x+14,innerWidth-w-8)+"px";
    tip.style.top=Math.max(y-h-12,8)+"px";}
  const hideTip=()=>tip.style.opacity=0;
  const fmt=n=>Math.round(n).toLocaleString("en");

  // ---- click popup (persistent location details) -----------------------
  const pop=document.createElement("div");
  pop.className="popup"; pop.setAttribute("role","dialog"); pop.hidden=true;
  document.querySelector(".mapbox").appendChild(pop);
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
  // "Why here": the reason for the pin and the literature behind it
  // (web/evidence.py; data/manual/bibliography.csv)
  const BASIS={cited:"Identified from the literature below",
    reason:"Identified as follows",
    doubt:"Doubtful identification",
    area:"Approximate position",
    confirmed:"Matched on the modern name",
    dataset:"Modern name as given in the transcribed dataset",
    name:"Matched on the modern name",
    hand:"Placed by hand",
    none:"Not located"};
  function refHtml(k){
    const b=(DATA.bib||{})[k]; if(!b)return "";
    return `<li>${b[1]?`<a href="${esc(b[1])}" target="_blank" rel="noopener">${esc(b[0])}</a>`:esc(b[0])}</li>`;
  }
  function whyOne(m,named){
    const e=(DATA.evidence||{})[m.p.id]; if(!e)return "";
    const found=lvl=>(e.m||[]).filter(x=>x[4]===lvl).map(([k,loc,form,mod])=>
      `<li><i>${esc(form)}</i> = ${esc(mod)}${loc?` (${esc(loc)})`:""}`
      +`<span class="ps-h2">${esc(((DATA.bib||{})[k]||[k])[0])}</span></li>`).join("");
    const yes=found(1), maybe=found(0);
    return (named?`<div class="pw-n">${esc(m.p.name)}</div>`:"")
      +`<div class="pw-b">${BASIS[e.b]||""}</div>`
      +(e.r?`<div class="pw-r">${esc(e.r)}</div>`:"")
      +(e.s?`<div class="ps-h">Literature</div><ul>${e.s.map(refHtml).join("")}</ul>`:"")
      +(yes?`<div class="ps-h">Same form, same place</div><ul>${yes}</ul>`:"")
      +(maybe?`<div class="ps-h">Similar form, same place</div><ul>${maybe}</ul>`:"")
      +(e.v?`<div class="ps-h2">Spellings: ${e.v.map(esc).join(", ")}</div>`:"");
  }
  const PHONE=matchMedia("(max-width:700px),(pointer:coarse) and (max-height:500px)");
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
    const extra=V().popupExtra?V().popupExtra(r,year):"";
    return `<button class="popup-x" type="button" aria-label="Close">×</button>`
      +`<div class="pt">${esc(titleOf(r))}</div>`
      +(mods?`<div class="pm">= ${mods}</div>`:"")
      +`<div class="pr">${DATA.counties[p.cty].name} county · ${year}</div>`
      +(V().noTax?"":`<div class="pr">Taxable <b>${fmt(r.tax)}</b> selišta`
        +(r.ab>0?` · abandoned <b>${fmt(r.ab)}</b>`:"")+`</div>`)
      +cz+extra+list+stHtml+loc
      +`<div class="pc"><span class="dot" style="background:var(--${TIER[tier].k})">`
      +`</span>${TIER[tier].label}</div>`
      +noteHtml
      +`<details class="pw"${PHONE.matches?"":" open"}><summary>Why here</summary><div class="pw-body">`
      +mem.map(m=>whyOne(m,multi(r))).join("")+`</div></details>`;
  }
  // The details open in a drawer: a right-hand panel, a bottom sheet on
  // phones. The map stays usable behind it; it closes with x, Esc or a
  // year/view change, not by panning or zooming.
  function showPopup(r,tier,year,ev){
    pop.innerHTML=popupHtml(r,tier,year);
    pop.hidden=false; hideTip();
    pop.scrollTop=0;
    pop.querySelector(".popup-x").onclick=closePopup;
    // keep the chosen marker out from under the drawer
    const r0=mapSvg.getBoundingClientRect();
    if(!PHONE.matches){const lim=r0.right-pop.offsetWidth-30;
      if(ev.clientX>lim){vb.x+=(ev.clientX-lim)/r0.width*vb.w;applyVB();drawMarkers();}}
    else{const lim=innerHeight-pop.offsetHeight-30;
      if(ev.clientY>lim&&lim>r0.top+40){vb.y+=(ev.clientY-lim)/r0.height*vb.h;applyVB();drawMarkers();}}
  }
  addEventListener("keydown",e=>{if(e.key==="Escape")closePopup();});

  // ---- duplicate-coordinate spread (visual only; lat/lon unchanged) ------
  const GOLDEN=Math.PI*(3-Math.sqrt(5));
  // Pins within ~150 m count as one spot. An area pin typed a few metres off
  // its village would otherwise sit hidden under it, the labels overprinted.
  // Located places only; the best tier, then the lowest id, anchors a spot.
  const spotOf=new Map();
  {const anchors=[];
   DATA.places.map(a=>byId[a[0]]).filter(p=>p.tier!==2)
     .sort((a,b)=>a.tier-b.tier||a.id-b.id).forEach(p=>{
       let s=anchors.find(q=>Math.hypot((q.lat-p.lat)*111200,(q.lon-p.lon)*77200)<150);
       if(!s)anchors.push(s=p);
       spotOf.set(p.id,`${s.lat},${s.lon}`);});}
  const coordKey=p=>spotOf.get(p.id)||`${p.lat},${p.lon}`;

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
      // radBase (NOT rad) on purpose: cluster-spread positions must stay fixed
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
      +(V().noTax?"":`<br>taxable <b>${fmt(r.tax)}</b> selišta`
      +(r.ab>0?` · abandoned ${fmt(r.ab)}`:""))
      +(r.cats?`<br>`+r.cats.map(c=>CAT_LABEL[c]).join(", "):"")
      +(V().tipExtra?V().tipExtra(r):"")
      +`<br><span class="m">${TIER[tier].label}</span>`;
  }

  // ---- shared helpers for the views ------------------------------------------
  const burdenMap=year=>{const m={};(DATA.burden[year]||[]).forEach(e=>m[e[0]]=e);return m;};
  const plainRows=year=>(DATA.burden[year]||[]).map(e=>({p:byId[e[0]],tax:e[1],ab:e[2]}));
  const mixC=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  const ramp=(stops,t)=>{t=Math.max(0,Math.min(1,t));
    const k=t*(stops.length-1),i=Math.min(stops.length-2,Math.floor(k));
    return mixC(stops[i],stops[i+1],k-i);};
  const rgb=c=>`rgb(${c[0]},${c[1]},${c[2]})`;
  const SEQ=[[253,232,150],[237,161,0],[168,60,20]];   // pale → amber → brown
  const TEAL=[[200,230,232],[64,160,160],[14,66,88]];  // pale → teal → deep
  // the location-confidence key sits on its own row under the rest of a legend
  // Legend entries that carry data-k (a category of the current map) or data-t
  // (a location tier) switch those markers off and on when clicked.
  const hiddenKeys=new Set(), hiddenTiers=new Set();
  const keyAttr=k=>k==null?"":` data-k="${k}" role="button" tabindex="0" title="Click to hide or show"`;
  const rowHidden=r=>{const VW=V();
    if(showCert&&r.p&&hiddenTiers.has(r.p.tier))return true;
    if(!hiddenKeys.size||!VW.key)return false;
    const k=VW.key(r),ks=Array.isArray(k)?k:[k];
    return ks.length>0&&ks.every(x=>hiddenKeys.has(String(x)));};
  const tierRow=inner=>showCert?`<div class="tier-key">${inner}</div>`:"";
  const tierKey=()=>tierRow(`<span class="item"><span class="m">Ring colour = location:</span></span>`
    +TIER.map((t,i)=>`<span class="item" data-t="${i}" role="button" tabindex="0" title="Click to hide or show">`
    +`<span class="dot" style="background:var(--${t.k})"></span>`
    +`<span class="m">${t.label}</span></span>`).join(""));
  const item=(col,label,n,key)=>`<span class="item"${keyAttr(key)}><span class="dot" style="background:${col}"></span>`
    +`${label}${n==null?"":` <span class="m">(${n})</span>`}</span>`;
  const countiesIn=rows=>new Set(rows.map(r=>r.p&&r.p.cty));
  const ctyName=c=>DATA.counties[c].name;
  const sumBy=(rows,f)=>rows.reduce((s,r)=>s+f(r),0);

  // which years each place / county has a list in (coverage view, charts)
  const placeYears={}, countyYears={};
  Object.keys(DATA.burden).forEach(y=>DATA.burden[y].forEach(e=>{
    (placeYears[e[0]]=placeYears[e[0]]||[]).push(+y);
    const p=byId[e[0]]; if(!p)return;
    (countyYears[p.cty]=countyYears[p.cty]||new Set()).add(+y);}));

  // ---- the views ---------------------------------------------------------------
  const SUBS={
    selista:`Taxable <i>selišta</i> in Zagreb, Križevci, Varaždin and Virovitica counties by year`,
    status:`Why <i>selišta</i> were abandoned (burned, deserted, deaths, Turks) in the same four counties, by year`,
    change:`How the taxable <i>selišta</i> of each place changed between two lists. Choose the year to compare with (top right of the map) and the year on the slider.`,
    holders:`Who held the <i>selišta</i>: church, crown, officials, towns and lords`,
    density:`Where the taxable <i>selišta</i> were densest, smoothed over the land`,
    coverage:`Which places each list covers, and where the sources have gaps`,
    hearths:`1553: the <i>dica</i> (land tax, counted in <i>selišta</i>) beside the <i>dimnica</i> (hearth tax, counted in hearths); the dimnica list covers Zagreb county only`,
    widows:`Holdings listed under widows (<i>relicta</i>), heirs (<i>heredes</i>) and orphans (<i>orphani</i>)`,
    turnover:`Did the same people hold a place from one list to the next, and is a place new or dropped?`
  };
  const VIEWS={};

  // 1. Taxable selišta (the original map)
  VIEWS.selista={group:"map",sub:SUBS.selista,
    years:()=>DATA.years,
    rows:plainRows,
    rad:r=>rBase(r.tax),
    mk:(r,x,y,rr,tcol,tier)=>marker(r.p.cty,x,y,rr,tcol,[.82,.82,.5][tier]),
    legend:rows=>{
      const tc=[0,1,2].map(t=>rows.filter(r=>r.p.tier===t).length);
      const shapes=[4,1,2,3].map(c=>
        `<span style="color:var(--ink2)">${SHAPEGLYPH[c]}</span>&nbsp;${DATA.counties[c].name}`)
        .join("&nbsp;&nbsp;");
      // shape glyphs are only accurate when DEBUG draws per-county shapes;
      // otherwise every marker is a circle, so the county key is dropped.
      return (DEBUG?`<span class="item"><span class="m">County:</span> ${shapes}</span>`:"")
        +`<span class="item"><span class="dot" style="width:8px;height:8px"></span>`
        +`<span class="dot" style="width:18px;height:18px"></span>`
        +`<span class="m">smaller → larger tax base</span></span>`
        +tierRow(TIER.map((t,i)=>`<span class="item" data-t="${i}" role="button" tabindex="0" title="Click to hide or show"><span class="dot" style="background:var(--${t.k})"></span>${t.label} <span class="m">(${tc[i]})</span></span>`).join(""));}};

  // 2. Abandoned selišta (a glyph per cause)
  VIEWS.status={group:"map",sub:SUBS.status,
    years:()=>DATA.statusYears,
    rows:year=>{const tax={};(DATA.burden[year]||[]).forEach(e=>tax[e[0]]=e[1]);
      return (DATA.status[year]||[]).map(e=>({p:byId[e[0]],tax:tax[e[0]]||0,
        ab:e[1]||0,cats:e[2]}));},
    key:r=>r.cats||[],
    rad:r=>5+1.5*Math.sqrt(Math.min(r.ab,80)),
    mk:(r,x,y,rr,tcol,tier)=>glyphMarker(r.cats,x,y,rr,tcol,tier===2?.6:1),
    legend:rows=>{
      const sc={};CATS.forEach(c=>sc[c]=rows.filter(r=>r.cats&&r.cats.includes(c)).length);
      return CATS.map(c=>`<span class="item glyph-key"${keyAttr(c)}>${glyphSvg(c)}${CAT_LABEL[c]} `
        +`<span class="m">(${sc[c]})</span></span>`).join("")
        +tierKey()+`<span class="item"><span class="m">size = abandoned selišta</span></span>`;},
    merge:g=>{g.cats=[];g.members.forEach(m=>m.cats.forEach(c=>{
        if(!g.cats.includes(c))g.cats.push(c);}));
      g.cats.sort((a,b)=>CATS.indexOf(a)-CATS.indexOf(b));}};

  // 3. Change between two lists
  let chgBase=1507, chgMax=1;
  const LOSS="#d95926", GAIN="#2a78d6";
  VIEWS.change={group:"map",sub:SUBS.change,
    years:()=>DATA.years,
    ctl:()=>`<label>Compare with <select id="chg-base" aria-label="Baseline year">`
      +DATA.years.map(y=>`<option${y===chgBase?" selected":""}>${y}</option>`).join("")
      +`</select></label>`,
    bind:()=>{$("chg-base").onchange=e=>{chgBase=+e.target.value;sync();};},
    rows:year=>{
      const A=burdenMap(chgBase),B=burdenMap(year);
      const ca=countiesIn(Object.values(A).map(e=>({p:byId[e[0]]})));
      const cb=countiesIn(Object.values(B).map(e=>({p:byId[e[0]]})));
      const rows=[];chgMax=1;
      new Set([...Object.keys(A),...Object.keys(B)]).forEach(k=>{
        const p=byId[k];
        if(!p||!ca.has(p.cty)||!cb.has(p.cty))return;   // a county listed in only one year
        const a=A[k],b=B[k],t0=a?a[1]:0,t1=b?b[1]:0;
        chgMax=Math.max(chgMax,Math.abs(t1-t0));
        rows.push({p,tax:t1,ab:b?b[2]:0,base:t0,delta:t1-t0,state:!a?"new":!b?"gone":"both"});});
      return rows;},
    key:r=>r.delta<0?"loss":r.delta>0?"gain":"same",
    rad:r=>rBase(Math.abs(r.delta)),
    mk:(r,x,y,rr,tcol,tier,sc)=>{
      const col=r.delta<0?LOSS:r.delta>0?GAIN:cssv("--muted");
      return dot(x,y,rr,col,tcol,r.delta===0?.45:.4+.55*Math.min(1,Math.abs(r.delta)/chgMax));},
    merge:g=>{g.delta=sumBy(g.members,m=>m.delta);g.base=sumBy(g.members,m=>m.base);
      const st=new Set(g.members.map(m=>m.state));g.state=st.size===1?[...st][0]:"both";},
    tipExtra:r=>`<br>${fmt(r.base)} → ${fmt(r.tax)} (<b>${r.delta>0?"+":""}${fmt(r.delta)}</b>)`
      +(r.state==="new"?` · not listed in ${chgBase}`:r.state==="gone"?" · not listed this year":""),
    popupExtra:r=>`<div class="pr">Compared with ${chgBase}: ${fmt(r.base)} → ${fmt(r.tax)} `
      +`(<b>${r.delta>0?"+":""}${fmt(r.delta)}</b>)`
      +(r.state==="new"?` — not listed in ${chgBase}`:r.state==="gone"?" — not listed this year":"")+`</div>`,
    notice:(year,rows)=>{
      const A=countiesIn(plainRows(chgBase)),B=countiesIn(plainRows(year));
      const out=Object.keys(DATA.counties).filter(c=>!(A.has(+c)&&B.has(+c))).map(c=>ctyName(c));
      return `Change in taxable selišta, ${chgBase} → ${year}.`
        +(out.length?` Left out because they have no list in both years: ${out.join(", ")}.`:"")
        +` Places listed in only one of the two years count as new (more) or gone (fewer).`;},
    legend:rows=>{
      const n=f=>rows.filter(f).length, d=sumBy(rows,r=>r.delta);
      return item(LOSS,"fewer selišta",n(r=>r.delta<0),"loss")
        +item(GAIN,"more selišta",n(r=>r.delta>0),"gain")
        +item(cssv("--muted"),"unchanged",n(r=>r.delta===0),"same")
        +`<span class="item"><span class="m">of which listed in only one year: new ${n(r=>r.state==="new")} · gone ${n(r=>r.state==="gone")}</span></span>`
        +`<span class="item"><span class="m">net change in these places: ${d>0?"+":""}${fmt(d)}</span></span>`
        +tierKey();}};

  // 4. Holders (+ optional settlement-type badges)
  const HG=DATA.holderGroups||[], hgLab={};
  HG.forEach(g=>{hgLab[g[0]]=g[1];});
  // one plain monochrome icon per holder group (the colour is left to the
  // location-confidence ring); "other / unspecified" is a small plain dot
  const HICON={
    p:`<path d="M-.15,-1 h.3 v.45 h.45 v.3 h-.45 v1.2 h-.3 v-1.2 h-.45 v-.3 h.45z"/>`,
    b:`<path d="M0,-.95 C.5,-.5 .75,0 .65,.55 L-.65,.55 C-.75,0 -.5,-.5 0,-.95Z M-.8,.7 h1.6 v.25 h-1.6z"/>`,
    c:`<path d="M-.9,-.1 L0,-.85 L.9,-.1Z M-.7,.02 h.28 v.8 h-.28z M-.14,.02 h.28 v.8 h-.28z M.42,.02 h.28 v.8 h-.28z M-.9,.88 h1.8 v.18 h-1.8z"/>`,
    m:`<path d="M0,-.95 C.45,-.95 .6,-.45 .55,0 L.9,.95 L-.9,.95 L-.55,0 C-.6,-.45 -.45,-.95 0,-.95Z"/>`,
    k:`<path d="M-.9,.6 L-.9,-.55 L-.45,-.05 L0,-.75 L.45,-.05 L.9,-.55 L.9,.6Z M-.9,.75 h1.8 v.22 h-1.8z"/>`,
    o:`<path fill-rule="evenodd" d="M-.65,-.95 h.9 l.4,.4 v1.5 h-1.3z M-.4,-.3 h.8 v.16 h-.8z M-.4,.1 h.8 v.16 h-.8z M-.4,.5 h.5 v.16 h-.5z"/>`,
    t:`<path d="M-.75,.95 V-.65 H-.45 V-.3 H-.15 V-.65 H.15 V-.3 H.45 V-.65 H.75 V.95Z"/>`,
    n:`<path d="M-.7,-.85 H.7 V0 C.7,.5 .3,.8 0,.98 C-.3,.8 -.7,.5 -.7,0Z"/>`};
  const hIconSvg=(g,size)=>g==="u"
    ?`<svg viewBox="-1.1 -1.1 2.2 2.2" width="${size||16}" height="${size||16}" aria-hidden="true"><circle r=".35" fill="currentColor" opacity=".6"/></svg>`
    :`<svg viewBox="-1.1 -1.1 2.2 2.2" width="${size||16}" height="${size||16}" aria-hidden="true"><g fill="currentColor">${HICON[g]}</g></svg>`;
  const hiddenGroups=new Set();
  let showSettle=false;
  const holdCache={};
  function holdersOf(year){
    if(!holdCache[year]){const m={};
      (DATA.holders[year]||[]).forEach(e=>{const d={};
        e[1].split(",").forEach(s=>{const k=s.split(":");d[k[0]]=+k[1];});m[e[0]]=d;});
      holdCache[year]=m;}
    return holdCache[year];}
  const domOf=d=>{let b=-1,k=null;for(const g in d)if(d[g]>b||k===null){b=d[g];k=g;}return k;};
  function holdRows(year,filtered){
    const H=holdersOf(year),S=(DATA.settle||{})[year]||{},out=[];
    (DATA.burden[year]||[]).forEach(e=>{
      const p=byId[e[0]];if(!p)return;
      let d=H[e[0]];
      if(!d)d={u:e[1]};
      else{const s=sumBy(Object.values(d),v=>v);
        if(e[1]-s>.05)d=Object.assign({},d,{u:(d.u||0)+e[1]-s});}
      if(filtered&&hiddenGroups.size){
        const v={};let any=false;
        for(const g in d)if(!hiddenGroups.has(g)){v[g]=d[g];any=true;}
        if(!any)return; d=v;}
      out.push({p,tax:sumBy(Object.values(d),v=>v),ab:e[2],groups:d,dom:domOf(d),settle:S[e[0]]||""});});
    return out;}
  const settleFam=t=>/castr|castell|fortal|arx/.test(t)?"f":/oppid/.test(t)?"m"
    :/cantor|capitul|abbat/.test(t)?"c":"d";
  const FAMS={f:"castle / fortress",m:"market town",c:"church / chapter benefice",d:"district / estate"};
  function badge(fam,x,y,s,col){
    const a={fill:col,stroke:cssv("--surface"),"stroke-width":.8,
      "vector-effect":"non-scaling-stroke","pointer-events":"none"};
    if(fam==="f")return el("rect",Object.assign({x:x-s,y:y-s,width:2*s,height:2*s},a));
    if(fam==="m")return el("rect",Object.assign({x:x-s,y:y-s,width:2*s,height:2*s,
      transform:`rotate(45 ${x} ${y})`},a));
    if(fam==="c")return el("path",Object.assign({d:`M${x-s*.35},${y-s}h${s*.7}v${s*.65}h${s*.65}v${s*.7}h${-s*.65}v${s*.65}h${-s*.7}v${-s*.65}h${-s*.65}v${-s*.7}h${s*.65}z`},a));
    return el("polygon",Object.assign({points:`${x},${y-s} ${x+s},${y+s*.8} ${x-s},${y+s*.8}`},a));}
  VIEWS.holders={group:"map",sub:SUBS.holders,
    years:()=>DATA.years,
    ctl:()=>`<label><input type="checkbox" id="hold-settle"${showSettle?" checked":""}> `
      +`Show settlement types (castle, market town …)</label>`,
    bind:()=>{$("hold-settle").onchange=e=>{showSettle=e.target.checked;sync();};},
    rows:year=>holdRows(year,true),
    rad:r=>r.dom==="u"?3:Math.max(6.5,rBase(r.tax)),
    mk:(r,x,y,rr,tcol,tier,sc)=>{
      let c;
      if(r.dom==="u")c=dot(x,y,rr,cssv("--muted"),tcol,[.8,.8,.5][tier]);
      else{
        c=el("g",{class:"marker glyph",opacity:tier===2?.6:1});
        c.appendChild(el("circle",{cx:x,cy:y,r:rr,fill:cssv("--surface"),stroke:tcol,
          "stroke-width":1.5,"vector-effect":"non-scaling-stroke"}));
        const q=el("g",{transform:`translate(${x} ${y}) scale(${rr*.68})`,fill:cssv("--ink")});
        q.innerHTML=HICON[r.dom];c.appendChild(q);}
      if(!showSettle||!r.settle)return c;
      const g=el("g",{class:"marker"});g.appendChild(c);
      g.appendChild(badge(settleFam(r.settle),x+rr*.8,y-rr*.8,Math.max(rr*.5,2.8*sc),cssv("--ink")));
      return g;},
    merge:g=>{g.groups={};g.members.forEach(m=>{for(const k in m.groups)
        g.groups[k]=(g.groups[k]||0)+m.groups[k];});
      g.dom=domOf(g.groups);const s=g.members.find(m=>m.settle);g.settle=s?s.settle:"";},
    tipExtra:r=>`<br><span class="m">mostly ${esc(hgLab[r.dom]||"")}</span>`
      +(showSettle&&r.settle?`<br>seat type: ${esc(r.settle)}`:""),
    popupExtra:r=>{
      const gs=Object.keys(r.groups).sort((a,b)=>r.groups[b]-r.groups[a]);
      return `<div class="ps"><div class="ps-h">Held by</div>`+gs.map(g=>
        `<div class="ps-r"><span><span class="hicon">${hIconSvg(g,14)}</span> `
        +`${esc(hgLab[g]||g)}</span><b>${fmt(r.groups[g])}</b></div>`).join("")+`</div>`
        +(r.settle?`<div class="pr">Seat type in the list: <i>${esc(r.settle)}</i></div>`:"");},
    notice:year=>`Icon = the largest holder group at each place (more than one may hold land there; the popup shows all); a small grey dot means unnamed individuals. `
      +`Holders are grouped from the lists' institution and title fields; unnamed individuals fall under “Other”.`
      +(showSettle?` Settlement types are recorded for only about 5–10% of entries, so most places have no badge.`:""),
    legend:()=>{
      const all=holdRows(curYear,false),cnt={};
      all.forEach(r=>cnt[r.dom]=(cnt[r.dom]||0)+1);
      let h=HG.map(g=>`<label class="item"><input type="checkbox" data-g="${g[0]}"`
        +`${hiddenGroups.has(g[0])?"":" checked"}><span class="hicon">${hIconSvg(g[0],16)}</span>`
        +`${g[1]} <span class="m">(${cnt[g[0]]||0})</span></label>`).join("");
      if(showSettle)h+=`<div class="tier-key"><span class="item"><span class="m">Settlement type badge:</span></span>`
        +Object.keys(FAMS).map(f=>`<span class="item"><svg width="14" height="14" viewBox="-6 -6 12 12">`
        +badge(f,0,0,4.5,"currentColor").outerHTML+`</svg><span class="m">${FAMS[f]}</span></span>`).join("")+`</div>`;
      return h+tierKey();},
    legendBind:()=>{$("map-legend").querySelectorAll("input[data-g]").forEach(b=>
      b.onchange=()=>{if(b.checked)hiddenGroups.delete(b.dataset.g);else hiddenGroups.add(b.dataset.g);sync();});}};

  // 5. Density (kernel-smoothed selišta)
  const DK={W:260,gmax:{}};
  let densMetric="tax";
  function densKernel(){
    if(DK.k)return DK.k;
    const sig=12/kmPerUnit*DK.W/MW,R=Math.ceil(2.5*sig),n=2*R+1,k=new Float32Array(n*n);
    for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++)k[(j+R)*n+i+R]=Math.exp(-(i*i+j*j)/(2*sig*sig));
    DK.k={k,R,n};return DK.k;}
  function densGrid(year,metric,hidden){
    const W=DK.W,H=Math.round(W*MH/MW),g=new Float32Array(W*H),f=W/MW,K=densKernel();
    (DATA.burden[year]||[]).forEach(e=>{
      const p=byId[e[0]];if(!p||p.tier===2||(hidden&&hidden.has(p.cty)))return;
      const w=metric==="ab"?e[2]:e[1];if(!(w>0))return;
      const cx=Math.round(px(p.lon)*f),cy=Math.round(py(p.lat)*f);
      for(let j=-K.R;j<=K.R;j++){const yy=cy+j;if(yy<0||yy>=H)continue;
        for(let i=-K.R;i<=K.R;i++){const xx=cx+i;if(xx<0||xx>=W)continue;
          g[yy*W+xx]+=w*K.k[(j+K.R)*K.n+i+K.R];}}});
    return g;}
  function densMax(metric){   // one scale for every year, so years compare
    if(!DK.gmax[metric]){let m=0;
      DATA.years.forEach(y=>{const g=densGrid(y,metric,null);for(let i=0;i<g.length;i++)if(g[i]>m)m=g[i];});
      DK.gmax[metric]=m||1;}
    return DK.gmax[metric];}
  VIEWS.density={group:"map",sub:SUBS.density,
    years:()=>DATA.years,
    ctl:()=>`<label>Show <select id="dens-metric" aria-label="Density metric">`
      +`<option value="tax"${densMetric==="tax"?" selected":""}>taxable selišta</option>`
      +`<option value="ab"${densMetric==="ab"?" selected":""}>abandoned selišta</option></select></label>`,
    bind:()=>{$("dens-metric").onchange=e=>{densMetric=e.target.value;sync();};},
    rows:plainRows,
    rad:()=>2.2,
    mk:(r,x,y,rr,tcol)=>dot(x,y,rr,cssv("--ink2"),tcol,.5),
    under:(g,year)=>{
      const W=DK.W,H=Math.round(W*MH/MW),gm=densMax(densMetric);
      const grid=densGrid(year,densMetric,hiddenCounties);
      const cv=document.createElement("canvas");cv.width=W;cv.height=H;
      const cx=cv.getContext("2d"),img=cx.createImageData(W,H);
      for(let i=0;i<grid.length;i++){
        const t=Math.sqrt(Math.min(1,grid[i]/gm)),c=ramp(SEQ,t);
        img.data[i*4]=c[0];img.data[i*4+1]=c[1];img.data[i*4+2]=c[2];
        img.data[i*4+3]=Math.round(255*Math.min(.9,Math.max(0,t-.12)*2));}
      cx.putImageData(img,0,0);
      g.appendChild(el("image",{href:cv.toDataURL(),x:0,y:0,width:MW,height:MH,
        preserveAspectRatio:"none",class:"density","pointer-events":"none"}));},
    notice:()=>`Each place's selišta are smoothed over about 12 km and added up; the colour scale is the same in every year, `
      +`so years can be compared. Places with no coordinates are left out. Counties without a list that year show no density.`,
    legend:()=>`<span class="item"><span class="m">fewer</span>`
      +[0,.25,.5,.75,1].map(t=>`<span class="dot" style="background:${rgb(ramp(SEQ,t))};width:16px;height:10px;border-radius:2px"></span>`).join("")
      +`<span class="m">more ${densMetric==="ab"?"abandoned":"taxable"} selišta around</span></span>`+tierKey()};

  // 6. Coverage
  // buckets of "in how many lists does the place appear"
  const COVB=[[1,1,"1 list"],[2,4,"2–4 lists"],[5,9,"5–9 lists"],[10,99,"10 or more lists"]];
  const covCol=n=>{const k=COVB.findIndex(b=>n>=b[0]&&n<=b[1]);return rgb(ramp(TEAL,k/(COVB.length-1)));};
  VIEWS.coverage={group:"map",sub:SUBS.coverage,
    years:()=>DATA.years,
    rows:year=>{
      const out=[];
      (DATA.burden[year]||[]).forEach(e=>{
        const p=byId[e[0]],ys=placeYears[e[0]];if(!p||!ys)return;
        out.push({p,tax:e[1],ab:e[2],n:ys.length,elig:countyYears[p.cty].size});});
      return out;},
    key:r=>COVB.findIndex(b=>r.n>=b[0]&&r.n<=b[1]),
    rad:r=>4.2,
    mk:(r,x,y,rr,tcol,tier)=>dot(x,y,rr,covCol(r.n),tcol,.92),
    merge:g=>{g.n=Math.max(...g.members.map(q=>q.n));g.elig=g.members[0].elig;},
    tipExtra:r=>`<br>listed in ${r.n} of the ${r.elig} lists of its county`,
    popupExtra:r=>`<div class="pr">Appears in <b>${r.n}</b> of the ${r.elig} lists its county has.</div>`,
    notice:()=>`Each place listed this year, coloured by how many of its county's lists it appears in (darker = more). `
      +`Most places appear in only a few lists, so a place missing from a list is normal and not by itself a gap in the source.`,
    legend:rows=>{
      const cnt=COVB.map(b=>rows.filter(r=>r.n>=b[0]&&r.n<=b[1]).length);
      return COVB.map((b,k)=>item(rgb(ramp(TEAL,k/(COVB.length-1))),`appears in ${b[2]}`,cnt[k],k)).join("")
        +tierKey();}};


  // 7. 1553: dica beside dimnica
  const HC_LESS="#d95926", HC_MORE="#2a78d6", HC_EQ="#1baf7a", HC_DICA="#8a8a85", HC_DIM="#9c6ade";
  const hcKind=r=>r.dica==null?"dim":r.dim==null?"dica":"both";
  const hcRatio=r=>r.dim/Math.max(r.dica,.5);
  const hcCol=r=>{const k=hcKind(r);
    if(k==="dim")return HC_DIM; if(k==="dica")return HC_DICA;
    const q=hcRatio(r); return q<.75?HC_LESS:q>1.33?HC_MORE:HC_EQ;};
  VIEWS.hearths={group:"map",sub:SUBS.hearths,noTax:true,
    years:()=>[1553],
    rows:()=>Object.keys(DATA.hearths||{}).map(id=>{const p=byId[id];if(!p)return null;
      const h=DATA.hearths[id];return {p,tax:h[0]||0,ab:0,dica:h[0],dim:h[1]};}).filter(Boolean),
    key:r=>{const k=hcKind(r);if(k!=="both")return k;const q=hcRatio(r);return q<.75?"less":q>1.33?"more":"eq";},
    rad:r=>rBase(Math.max(r.dica||0,r.dim||0)),
    mk:(r,x,y,rr,tcol)=>dot(x,y,rr,hcCol(r),tcol,hcKind(r)==="both"?.9:.55),
    merge:g=>{const d=g.members.filter(m=>m.dica!=null),h=g.members.filter(m=>m.dim!=null);
      g.dica=d.length?sumBy(d,m=>m.dica):null;g.dim=h.length?sumBy(h,m=>m.dim):null;g.tax=g.dica||0;},
    tipExtra:r=>`<br>dica ${r.dica==null?"not listed":fmt(r.dica)+" selišta"} · dimnica ${r.dim==null?"not listed":fmt(r.dim)+" hearths"}`,
    popupExtra:r=>`<div class="pr">Dica: <b>${r.dica==null?"not listed":fmt(r.dica)+"</b> selišta"}`
      +`<br>Dimnica: <b>${r.dim==null?"not listed":fmt(r.dim)+"</b> hearths"}`
      +(hcKind(r)==="both"?`<br>${(hcRatio(r)).toFixed(2)} hearths per selište`:"")+`</div>`,
    notice:()=>`1553 has two lists for the same places: the dica, a tax on <i>selišta</i>, and the dimnica, a tax on hearths. `
      +`Colour compares the two numbers place by place; size follows the larger. The two units differ, so equal numbers are not expected.`,
    legend:rows=>{const n=k=>rows.filter(r=>hcKind(r)===k).length,
        b=f=>rows.filter(r=>hcKind(r)==="both"&&f(hcRatio(r))).length;
      return item(HC_LESS,"in both: fewer hearths than selišta",b(q=>q<.75),"less")
        +item(HC_EQ,"in both: about equal",b(q=>q>=.75&&q<=1.33),"eq")
        +item(HC_MORE,"in both: more hearths than selišta",b(q=>q>1.33),"more")
        +item(HC_DICA,"dica only",n("dica"),"dica")+item(HC_DIM,"dimnica only",n("dim"),"dim")+tierKey();}};

  // 8. Widows, heirs, orphans
  let widKind="all";
  const WK={all:[0,1,2],w:[0],h:[1],o:[2]}, WN=["widows (relicta)","heirs (heredes)","orphans (orphani)"];
  const widVal=(d,ks)=>sumBy(ks,k=>d[k]);
  VIEWS.widows={group:"map",sub:SUBS.widows,
    years:()=>DATA.years.filter(y=>DATA.dep&&DATA.dep[y]),
    ctl:()=>`<label>Show <select id="wid-kind" aria-label="Kind of holder">`
      +`<option value="all"${widKind==="all"?" selected":""}>widows, heirs and orphans</option>`
      +`<option value="w"${widKind==="w"?" selected":""}>widows</option>`
      +`<option value="h"${widKind==="h"?" selected":""}>heirs</option>`
      +`<option value="o"${widKind==="o"?" selected":""}>orphans</option></select></label>`,
    bind:()=>{$("wid-kind").onchange=e=>{widKind=e.target.value;sync();};},
    rows:year=>{const D=(DATA.dep||{})[year]||{},out=[];
      (DATA.burden[year]||[]).forEach(e=>{const d=D[e[0]],p=byId[e[0]];if(!d||!p)return;
        const v=widVal(d,WK[widKind]);if(!v&&!sumBy(WK[widKind],k=>d[3+k]))return;
        out.push({p,tax:e[1],ab:e[2],dep:d,val:v});});
      return out;},
    rad:r=>rBase(Math.max(r.val,1)),
    mk:(r,x,y,rr,tcol)=>dot(x,y,rr,rgb(ramp(SEQ,r.tax?r.val/r.tax:1)),tcol,.9),
    merge:g=>{g.dep=[0,0,0,0,0,0].map((_,i)=>sumBy(g.members,m=>m.dep[i]));g.val=widVal(g.dep,WK[widKind]);},
    tipExtra:r=>`<br>held by ${WN.map((n,k)=>r.dep[3+k]?`${r.dep[3+k]} ${n.split(" ")[0]} (${fmt(r.dep[k])} s.)`:"").filter(Boolean).join(", ")}`,
    popupExtra:r=>`<div class="pr">Held by `+WN.map((n,k)=>r.dep[3+k]?`<b>${r.dep[3+k]}</b> ${n}: ${fmt(r.dep[k])} selišta`:"").filter(Boolean).join("; ")
      +` — ${r.tax?Math.round(100*r.val/r.tax):0}% of the place's ${fmt(r.tax)} taxable selišta (selection).</div>`,
    notice:()=>`Places with entries held by widows (<i>relicta</i>), heirs (<i>heredes</i>) or orphans (<i>orphani</i>). `
      +`Size = selišta held that way; colour = their share of the place's selišta (paler to darker). Other kinship words (<i>filius</i>, <i>puella</i>, <i>uxor</i>) are not counted. `
      +`Only some lists record family status, so an empty year is not evidence of none.`,
    legend:rows=>`<span class="item"><span class="m">share of the place's selišta:</span> <span class="m">0%</span>`
      +[0,.25,.5,.75,1].map(t=>`<span class="dot" style="background:${rgb(ramp(SEQ,t))};width:16px;height:10px;border-radius:2px"></span>`).join("")
      +`<span class="m">100%</span></span><span class="item"><span class="m">${rows.length} places · ${fmt(sumBy(rows,r=>r.val))} selišta</span></span>`+tierKey()};

  // 9. Persistence and turnover
  const TC={same:"#1baf7a",mix:"#eda100",chg:"#d95926",new:"#2a78d6",unk:"#8a8a85"};
  const TL={same:"mostly the same holders",mix:"some holders changed",chg:"mostly new holders",
    new:"new in this list",unk:"no named holder to compare"};
  const nextYear=r=>{const ys=(DATA.countyYears||{})[r.p.cty]||[];return ys.find(v=>v>r.year);};
  VIEWS.turnover={group:"map",sub:SUBS.turnover,
    years:()=>DATA.years.filter(y=>DATA.turnover&&DATA.turnover[y]),
    rows:year=>{const T=DATA.turnover[year]||{},out=[];
      (DATA.burden[year]||[]).forEach(e=>{const p=byId[e[0]],t=T[e[0]];if(!p||!t)return;
        const [py,cont,tot]=t;
        const st=cont==null?"new":!tot?"unk":cont/tot>=.67?"same":cont/tot>=.33?"mix":"chg";
        const ys=placeYears[e[0]]||[],ny=((DATA.countyYears||{})[p.cty]||[]).find(v=>v>+year);
        out.push({p,tax:e[1],ab:e[2],py,share:tot?cont/tot:null,st,year:+year,
          dropped:ny!=null&&!ys.includes(ny),ny});});
      return out;},
    key:r=>r.st,
    rad:r=>rBase(r.tax),
    mk:(r,x,y,rr,tcol)=>dot(x,y,rr,TC[r.st],tcol,.85),
    merge:g=>{const o=["chg","mix","same","new","unk"];g.st=o.find(k=>g.members.some(m=>m.st===k));
      g.dropped=g.members.every(m=>m.dropped);},
    tipExtra:r=>`<br>${TL[r.st]}`+(r.dropped?" · not in the next list":""),
    popupExtra:r=>`<div class="pr">Compared with the county's previous list (${r.py}): <b>${TL[r.st]}</b>`
      +(r.share!=null?` — ${Math.round(100*r.share)}% of the selišta held by someone who held here then`:"")
      +(r.st==="new"?` — the place was not listed in ${r.py}`:"")
      +(r.dropped?`<br>Not listed again in the next list (${r.ny}).`:"")+`</div>`,
    notice:()=>`Each place is compared with its county's previous list: new (not listed then), or by the share of its selišta held by a person or institution that held here then. `
      +`Holders are matched by normalised name, so spelling variants of one person can look like a change. A place not listed is not necessarily gone.`,
    legend:rows=>Object.keys(TC).map(k=>item(TC[k],TL[k],rows.filter(r=>r.st===k).length,k)).join("")
      +`<span class="item"><span class="m">${rows.filter(r=>r.dropped).length} not in the next list</span></span>`+tierKey()};

  const MAP_TABS=[["selista","Taxable selišta"],["status","Abandoned selišta"],["change","Change"],
    ["holders","Holders"],
    ["density","Density"],["coverage","Coverage"],
    ["hearths","1553 hearths"],["widows","Widows & orphans"],["turnover","Turnover"]];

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
    curYear=year;
    // the view's own layer under the markers (district shapes, density, estates)
    if(V().under){const ug=el("g",{});svg.appendChild(ug);V().under(ug,year);}
    mapLegend();
    updateCountyToggles(year);
    const yn=$("year-note"), ynt=(DATA.yearNotes||{})[year];
    yn.hidden=!ynt; yn.innerHTML=ynt?`<b>${year}:</b> ${esc(ynt)}`:"";
    const vn=$("view-notice"), vnt=V().notice?V().notice(year):"";
    vn.hidden=!vnt; vn.innerHTML=vnt;
    // markers go in their own <g> so a zoom can resize them (keeping their
    // on-screen size constant) without rebuilding the static borders/rivers.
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
    const VW=V();
    // fallback (red) cloud behind, then yellow, then confident green on top;
    // within a tier largest first so small ones stay clickable.
    const raw=rowsOf(curYear).filter(r=>r.p&&!hiddenCounties.has(r.p.cty)&&!rowHidden(r));
    // merge places of one tier pinned at the same spot
    const groups=new Map(), all=[];
    raw.forEach(r=>{
      if(r.p.tier===2){all.push(r);return;}
      const k=coordKey(r.p)+"|"+r.p.tier;
      let g=groups.get(k);
      if(!g){g={p:r.p,tax:0,ab:0,members:[]};groups.set(k,g);all.push(g);}
      g.members.push(r); g.tax+=r.tax; g.ab+=r.ab;});
    groups.forEach(g=>{g.members.sort((a,b)=>b.tax-a.tax);g.p=g.members[0].p;
      if(VW.merge)VW.merge(g);});
    const layout=buildClusterLayout(all);
    // one label for a spot, naming every tier's places there
    const atSpot=new Map();
    if(showLabels)[0,1].forEach(t=>all.filter(r=>r.p.tier===t).forEach(r=>{
      const k=coordKey(r.p);
      if(!atSpot.has(k))atSpot.set(k,{first:r,members:[]});
      atSpot.get(k).members.push(...(r.members||[r]));}));
    [2,1,0].forEach(tier=>{
      all.filter(r=>r.p.tier===tier).sort((a,b)=>radBase(b)-radBase(a)).forEach(r=>{
        const v=visPos(r,layout);
        const c=showCert?VW.mk(r,v.x,v.y,rad(r)*sc,cssv("--"+TIER[tier].k),tier,sc)
          :VW.mk(r,v.x,v.y,rad(r)*sc,cssv("--good"),0,sc);
        c.addEventListener("pointerenter",ev=>showTip(tipHtml(r,tier,curYear),ev));
        c.addEventListener("pointermove",ev=>showTip(tip.innerHTML,ev));
        c.addEventListener("pointerleave",hideTip);
        c.addEventListener("click",ev=>{ev.stopPropagation();
          showPopup(r,tier,curYear,ev);});
        markersG.appendChild(c);
        const spot=tier===2?null:atSpot.get(coordKey(r.p));
        // a marker fanned out of its spot far enough to read apart (zoomed
        // in) gets its own label; the spot's shared label keeps the rest
        let apart=false;
        if(spot&&spot.first!==r){
          const f=visPos(spot.first,layout);
          apart=Math.hypot(v.x-f.x,v.y-f.y)/sc>16;}
        if(showLabels&&(!spot||spot.first===r||apart)){
          const t=el("text",{x:v.x,y:v.y-rad(r)*sc-3*sc,
            class:"place-label","text-anchor":"middle",
            "font-size":(LABEL_SIZE*Math.sqrt(msizeMult)*sc).toFixed(2)});
          t.textContent=titleOf(spot&&!apart?{p:r.p,members:spot.members}:r);
          markersG.appendChild(t);
        }});});
  }
  function mapLegend(){
    // counts are for the active year only
    const rows=curYear==null?[]:rowsOf(curYear).filter(r=>r.p);
    $("map-legend").innerHTML=V().legend(rows,curYear);
    if(V().legendBind)V().legendBind();
    const lg=$("map-legend");
    lg.querySelectorAll("[data-k],[data-t]").forEach(el=>{
      const set=el.dataset.k!=null?hiddenKeys:hiddenTiers, id=el.dataset.k!=null?el.dataset.k:+el.dataset.t;
      if(set.has(id))el.classList.add("off");
      const flip=()=>{set.has(id)?set.delete(id):set.add(id);drawMarkers();mapLegend();};
      el.onclick=flip;
      el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();flip();}};});
    // always present, so the legend row keeps its height; only invisible
    // until something is hidden
    const b=document.createElement("button");b.type="button";b.className="legend-reset";
    b.textContent="Show all";
    const any=hiddenKeys.size||hiddenGroups.size||(showCert&&hiddenTiers.size);
    b.style.visibility=any?"visible":"hidden"; b.tabIndex=any?0:-1;
    b.onclick=()=>{hiddenKeys.clear();hiddenTiers.clear();hiddenGroups.clear();sync();};
    const tk=lg.querySelector(".tier-key");   // inline with the entries, above the location key
    if(tk)lg.insertBefore(b,tk);else lg.appendChild(b);
  }

  // ---- controls --------------------------------------------------------
  function sync(){drawMap(cur());}
  let yearsList=DATA.years;
  const cur=()=>yearsList[+$("slider").value];
  $("theme").onclick=()=>{const d=!isDark();
    document.documentElement.setAttribute("data-theme",d?"dark":"light");
    $("theme").textContent=d?"Light":"Dark";sync();};

  // ---- marker size slider ----------------------------------------------------
  const msizeSlider=$("msize");
  if(msizeSlider)msizeSlider.oninput=()=>{
    msizeMult=+msizeSlider.value;
    if(typeof drawMarkers==="function")drawMarkers();   // radius reads msizeMult live
  };

  // ---- borders toggle (on by default) ----------------------------------------
  const bordersToggle=$("borders-toggle");
  if(bordersToggle)bordersToggle.onchange=()=>{
    showBorders=bordersToggle.checked; sync();};

  // ---- terrain toggle (on by default) --------------------------------------
  const terrainToggle=$("terrain-toggle");
  if(terrainToggle)terrainToggle.checked=showTerrain;   // not a restored state
  if(terrainToggle)terrainToggle.onchange=()=>{
    showTerrain=terrainToggle.checked; sync();};

  // ---- location-certainty toggle (on by default) -----------------------------
  const certToggle=$("cert-toggle");
  if(certToggle)certToggle.onchange=()=>{showCert=certToggle.checked;sync();};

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
    yearsList=V().years();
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
  function stopPlay(){if(timer){clearInterval(timer);timer=null;}$("play").textContent="▶";}
  $("play").onclick=()=>{
    if(timer){stopPlay();return;}
    $("play").textContent="⏸";sync();
    timer=setInterval(()=>{
      sl.value=(+sl.value+1)%yearsList.length;onSlide();
      if(+sl.value===yearsList.length-1)stopPlay();},900);};

  // ---- tabs -----------------------------------------------------------------
  function makeTabs(host,list){
    host.innerHTML=list.map(t=>`<button class="tab" role="tab" type="button" `
      +`data-view="${t[0]}" aria-selected="false">${t[1]}</button>`).join("");
    host.querySelectorAll(".tab").forEach(b=>b.onclick=()=>setView(b.dataset.view));}
  makeTabs($("tabs-maps"),MAP_TABS);
  function setCtl(){
    const c=$("view-ctl"),v=V();
    if(v.ctl){c.innerHTML=v.ctl();c.hidden=false;if(v.bind)v.bind();}
    else{c.innerHTML="";c.hidden=true;}}
  function setView(v,first){
    if(!VIEWS[v])v="selista";
    stopPlay();
    view=v;
    document.querySelectorAll(".tab").forEach(b=>
      b.setAttribute("aria-selected",b.dataset.view===v));
    // on phones the tab's options sit below the map (css/map.css)
    $("sub").innerHTML=matchMedia("(max-width:700px),(pointer:coarse) and (max-height:500px)").matches
      ?V().sub.replace("top right of the map","below the map"):V().sub;
    closePopup();
    // "Show certainty" starts on for the first map only; the user can still
    // switch it on elsewhere, and a view change resets it to that view's default
    showCert=v==="selista"; if(certToggle)certToggle.checked=showCert;
    hiddenKeys.clear(); hiddenTiers.clear(); hiddenGroups.clear();
    setCtl();
    buildSlider(first?1507:curYear||1507);
    sync(); markYear();
    if(!first)history.replaceState(null,"",v==="selista"?location.pathname+location.search:"#"+v);
  }
  setView(location.hash.slice(1)||"selista",true);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",sync);
})();
