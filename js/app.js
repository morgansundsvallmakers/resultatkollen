import {evaluateBadge,LEVEL_LABEL,precisionBadge,fieldBadge,militaryRapidBadge,evaluatePointsField} from "./markeskollen.js?v=precision8";
import {XlsxZip,children,first,descendants,parseXML,colNum,resolvePart,getCellValue,setCell,addColumnWidth,extendRange} from "./xlsx.js";

const $=id=>document.getElementById(id);
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const aliases={
  name:["namn","skytt","deltagare","skyttensnamn"],
  discipline:["gren","tavlingsform","disciplin"],
  group:["grupp","vapengrupp","vgrp","vpgr"],
  competition:["tavling","tavlingsnamn"],
  district:["arrangorskrets","krets","tavlingskrets"],
  date:["datum","tavlingsdatum"],
  score:["poang","totalpoang"],
  field:["faltresultat","faltpoang","traffar","resultatfalt"],
  series:["antalserier","serier"],
  badgeScore:["markesgrundandepoang"],
  badgeSeries:["markesgrundandeantalserier","markesgrundandeserier"],
  stations:["antalstationer","stationer"],
  max:["maxpoang","maximalpoang","maximalmojligpoang","maximaltmojligpoang","maxfaltpoang","maximalfaltpoang"],
  medal:["standardmedalj","standardmedaljer","standardmedaljniva","stdmedalj","stdmed"],
  highest:["hogstafordring","hogstauppfylldafordring"],
  note:["anmarkning","notering","anteckning"],
};
let current=null,loadToken=0;
let rowViews=[];
function toInt(value,allowP=false){
  const n=String(value??"").trim();
  if(!(allowP?/^\d+\s*p?$/i.test(n):/^\d+$/.test(n)))return null;
  const x=Number(n.replace(/\s*p$/i,""));
  return Number.isSafeInteger(x)?x:null;
}
function discipline(v){
  const d=norm(v);
  if(["precision","prec","precisionsskytte"].includes(d))return "precision";
  if(["milsnabb","militarsnabbmatch","militarsnabb"].includes(d))return "rapid";
  if(["falt","vanligfalt","faltskytte","nationellfalt"].includes(d))return "field";
  if(["poangfalt","poangfaltskytte"].includes(d))return "points";
  return "";
}
const bad=reason=>({label:"Kan inte bedömas",level:"unknown",reason});
export function scoreResult(row){
  const type=row.type,originalGroup=row.group.toUpperCase().trim();
  const group=originalGroup==="AO"?"A":originalGroup;
  if(!type)return bad("Okänd gren");
  if(!["A","B","C","R"].includes(group))return bad("Vapengrupp saknas eller stöds inte");
  if(/avbrut|vapenfel|oklart om alla genomf/i.test(row.note))return bad("Avbruten eller oklar omfattning");
  try{
    let result,s;
    if(type==="precision"){
      const override=String(row.badgeScore??"").trim()!==""||String(row.badgeSeries??"").trim()!=="";
      s=toInt(override?row.badgeScore:row.score);
      const count=toInt(override?row.badgeSeries:row.series);
      if(s===null||count===null||count<=0)return bad(override?"Märkesgrundande poäng eller antal serier saknas eller är ogiltigt":"Totalpoäng eller antal serier saknas");
      if(s>count*50)return bad("Poängen är högre än möjlig poäng för antal serier");
      if(override){
        const total=toInt(row.score), totalCount=toInt(row.series);
        if((total!==null&&s>total)||(totalCount!==null&&count>totalCount))return bad("Märkesgrundande delresultat överstiger totalresultatet");
      }
      result=evaluateBadge(precisionBadge,{weaponGroup:group,seriesCount:count,score:s});
      if(override)return {label:LEVEL_LABEL[result.level],level:result.level,reason:"Märkesgrundande: "+s+" p / "+count+" serier"};
    }else if(type==="rapid"){
      s=toInt(row.score);
      if(s===null||s>600)return bad("Totalpoängen saknas eller är ogiltig");
      result=evaluateBadge(militaryRapidBadge,{weaponGroup:group,seriesCount:1,score:s});
    }else if(type==="field"){
      const a=String(row.field).trim().match(/^(\d+)\s*\/\s*(\d+)$/);
      s=a?toInt(a[1]):toInt(row.field);
      const count=toInt(row.stations);
      if(s===null||count===null)return bad("Träffar eller antal stationer saknas");
      if(s>count*6)return bad("Träffarna är fler än möjlig omfattning");
      result=evaluateBadge(fieldBadge,{weaponGroup:group,seriesCount:count,score:s});
    }else{
      s=toInt(row.field||row.score,true);
      const max=toInt(row.max);
      if(s===null)return bad("Poängfältsresultat saknas");
      if(max===null||max<=0)return bad("Maxpoäng saknas");
      result=evaluatePointsField(group,s,max);
    }
    return {label:LEVEL_LABEL[result.level],level:result.level,reason:""};
  }catch(e){return bad(e.message||"Ogiltigt resultat");}
}
function cellMap(row,strings){
  const cells=new Map();for(const c of children(row,"c"))cells.set(colNum(c.getAttribute("r")),getCellValue(c,strings));return cells;
}
function headerMap(cells){
  const map={};
  for(const [col,txt] of cells.entries()){
    const normalized=norm(txt);if(!normalized)continue;
    for(const [key,accepted] of Object.entries(aliases))if(!map[key]&&accepted.includes(normalized))map[key]=col;
  }
  return map;
}
function formatDate(raw,date1904){
  const value=String(raw??"");
  if(/^\d{4,5}(\.\d+)?$/.test(value)){const n=Number(value);if(n>10000&&n<100000){const d=new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:30)+n*86400000);return d.toISOString().slice(0,10);}}
  return value;
}
export async function loadBook(file){
  if(file.size>35*1024*1024)throw Error("Välj en Excel-fil som är mindre än 35 MB.");
  if(!/\.xlsx$/i.test(file.name))throw Error("Välj en Excel-fil i .xlsx-format.");
  const zip=new XlsxZip(await file.arrayBuffer());
  const workbook=parseXML(await zip.text("xl/workbook.xml")), rels=parseXML(await zip.text("xl/_rels/workbook.xml.rels"));
  const stringRel=descendants(rels,"Relationship").find(e=>e.getAttribute("Type")?.endsWith("/sharedStrings"));
  let strings=[];
  if(stringRel){const sd=parseXML(await zip.text(resolvePart("xl/workbook.xml",stringRel.getAttribute("Target"))));strings=descendants(sd,"si").map(si=>descendants(si,"t").map(t=>t.textContent).join(""));}
  const relation=new Map(descendants(rels,"Relationship").filter(e=>e.getAttribute("TargetMode")!=="External").map(e=>[e.getAttribute("Id"),e.getAttribute("Target")]));
  const date1904=["1","true"].includes(first(workbook.documentElement,"workbookPr")?.getAttribute("date1904"));
  const sheets=[];
  for(const ws of descendants(workbook,"sheet")){
    const id=Array.from(ws.attributes).find(a=>a.localName==="id")?.value;
    if(!relation.has(id))continue;
    const path=resolvePart("xl/workbook.xml",relation.get(id));
    const xml=parseXML(await zip.text(path));
    const rows=children(first(xml.documentElement,"sheetData"),"row");
    let header=null,map=null;
    for(const row of rows.slice(0,60)){
      const m=headerMap(cellMap(row,strings));
      if(m.discipline&&m.group&&(m.score||m.field)){header=row;map=m;break;}
    }
    if(!header)continue;
    const headerNumber=Number(header.getAttribute("r"));
    const headerCells=cellMap(header,strings);
    let lastCol=0;
    for(const r of rows)for(const c of children(r,"c"))if(getCellValue(c,strings)!==""||first(c,"f"))lastCol=Math.max(lastCol,colNum(c.getAttribute("r")));
    const headerStyle=children(header,"c").find(c=>colNum(c.getAttribute("r"))===map.group)?.getAttribute("s")??null;
    const data=[];
    for(const row of rows){
      const number=Number(row.getAttribute("r"));if(number<=headerNumber)continue;
      const cells=cellMap(row,strings),get=k=>String(cells.get(map[k])??"");
      if(!get("discipline").trim()&&!get("group").trim())continue;
      const type=discipline(get("discipline"));
      if(!type&&!get("competition").trim()&&!get("group").trim())continue;
      const item={row,number,type,name:get("name").trim(),discipline:get("discipline"),group:get("group"),competition:get("competition"),district:get("district").trim(),date:formatDate(get("date"),date1904),score:get("score"),field:get("field"),series:get("series"),badgeScore:get("badgeScore"),badgeSeries:get("badgeSeries"),stations:get("stations"),max:get("max"),medal:get("medal").trim(),note:get("note")};
      item.result=scoreResult(item);data.push(item);
    }
    if(data.length){
      if(lastCol>=16384)throw Error("Inga fler Excel-kolumner får plats.");
      sheets.push({name:ws.getAttribute("name"),path,xml,header,headerNumber,headerStyle,map,lastCol,data});
    }
  }
  if(!sheets.length)throw Error("Inga resultatblad hittades. Rubrikraden behöver Gren, Grupp/Vapengrupp och Poäng eller Fältresultat.");
  return {file,zip,sheets,rows:sheets.flatMap(s=>s.data.map(row=>({...row,sheet:s})))};
}
const labels={ingen:"Ingen nivå",brons:"Brons",silver:"Silver",guld:"Guld",unknown:"Kan inte bedömas"};
function text(tag,value,className=""){const el=document.createElement(tag);el.textContent=value;if(className)el.className=className;return el;}
export function filterValue(r,key){
  switch(key){
    case "result":return r.field||r.score;
    case "scope":return r.series||r.stations||"–";
    case "badgeScore":return String(r.badgeScore??"").trim()||"–";
    case "badgeSeries":return String(r.badgeSeries??"").trim()||"–";
    case "max":return r.type==="points"?(r.max||"Saknas"):"–";
    case "level":return r.result.label;
    case "reason":return r.result.reason||"";
    default:return String(r[key]??"");
  }
}
export function matchesFilters(r,filters){
  return Object.entries(filters).every(([key,values])=>{
    const value="v:"+filterValue(r,key);
    return Array.isArray(values)?(!values.length||values.includes(value)):(!values||values===value);
  });
}
const columns=[
  ["name","Namn"],["date","Datum"],["competition","Tävling"],["district","Arrangörskrets"],["discipline","Gren"],
  ["group","Grupp"],["result","Resultat"],["scope","Serier/stationer"],["badgeScore","Märkesgrundande poäng"],["badgeSeries","Märkesgrundande antal serier"],["max","Maxpoäng"],
  ["medal","Standardmedalj"],["level","Högsta fordring"],["reason","Bedömningsnotering"]
];
const sortCollator=new Intl.Collator("sv",{numeric:true,sensitivity:"base"});
const sortLevels={ingen:0,brons:1,silver:2,guld:3};
let sortState={key:null,direction:1};
function sortParts(row,key){
  const value=String(filterValue(row,key)??"").trim();
  if(!value||value==="–"||value==="-"||value==="Saknas"||(key==="level"&&row.result.level==="unknown"))return null;
  if(key==="level")return [sortLevels[row.result.level]??value];
  if(key==="medal"){
    const rank=sortLevels[norm(value)];
    return [rank??value];
  }
  if(["result","scope","max","badgeScore","badgeSeries"].includes(key)){
    const match=value.match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?\s*p?$/i);
    if(match)return [Number(match[1].replace(",",".")),Number(match[2]||0)];
  }
  return [value];
}
export function compareRows(a,b,key,direction=1){
  const aa=sortParts(a,key),bb=sortParts(b,key);
  if(!aa||!bb)return aa?-1:bb?1:0;
  for(let i=0;i<Math.max(aa.length,bb.length);i++){
    const x=aa[i]??0,y=bb[i]??0;
    let c;
    if(typeof x==="number"&&typeof y==="number")c=x-y;
    else if(typeof x!==typeof y)c=typeof x==="number"?-1:1;
    else c=sortCollator.compare(String(x),String(y));
    if(c)return direction*c;
  }
  return 0;
}
function initSort(){
  for(const th of document.querySelectorAll(".tablewrap thead tr:first-child th")){
    const key=th.dataset.column; if(!key)continue;
    const label=th.textContent,button=document.createElement("button"),arrow=document.createElement("span");
    button.type="button";button.className="sort-trigger";button.dataset.sortKey=key;button.title="Sortera efter "+label;
    button.append(document.createTextNode(label),arrow);arrow.className="sort-arrow";arrow.setAttribute("aria-hidden","true");th.replaceChildren(button);
    button.addEventListener("click",()=>{
      if(sortState.key!==key)sortState={key,direction:1};
      else if(sortState.direction===1)sortState={key,direction:-1};
      else sortState={key:null,direction:1};
      applySort();
    });
  }
  $("resetSort").addEventListener("click",()=>{sortState={key:null,direction:1};applySort();});
  syncSort();
}
function syncSort(){
  for(const button of document.querySelectorAll("[data-sort-key]")){
    const active=button.dataset.sortKey===sortState.key;
    button.parentElement.setAttribute("aria-sort",active?(sortState.direction===1?"ascending":"descending"):"none");
    button.querySelector(".sort-arrow").textContent=active?(sortState.direction===1?"▲":"▼"):"↕";
    button.classList.toggle("sorted",active);
  }
  const reset=$("resetSort");
  reset.hidden=!sortState.key;
  if(sortState.key){
    const title=columns.find(([key])=>key===sortState.key)?.[1]||sortState.key;
    reset.textContent=title+" "+(sortState.direction===1?"↑":"↓")+" · Återställ sortering";
  }
}
function applySort(){
  const {key,direction}=sortState;
  const ordered=key?[...rowViews].sort((a,b)=>compareRows(a.row,b.row,key,direction)):rowViews;
  const fragment=document.createDocumentFragment();
  for(const {tr} of ordered)fragment.append(tr);
  $("rows").append(fragment);
  syncSort();
}

const hiddenColumns=new Set();
let hasNames=false,hasDistricts=false,hasBadgeScore=false,hasBadgeSeries=false;
const columnAvailable=key=>key==="name"?hasNames:key==="district"?hasDistricts:key==="badgeScore"?hasBadgeScore:key==="badgeSeries"?hasBadgeSeries:true;
const columnVisible=key=>columnAvailable(key)&&!hiddenColumns.has(key);
function tagColumns(row){
  Array.from(row.cells).forEach((cell,i)=>{if(columns[i])cell.dataset.column=columns[i][0];});
}
function initColumns(){
  for(const row of document.querySelectorAll(".tablewrap thead tr"))tagColumns(row);
  const options=$("columnOptions");
  if(!options)return;
  for(const [key,title] of columns){
    const label=document.createElement("label"),input=document.createElement("input");
    input.type="checkbox";input.value=key;input.checked=true;
    label.dataset.columnChoice=key;label.append(input,document.createTextNode(title));options.append(label);
    input.addEventListener("change",()=>{
      if(input.checked)hiddenColumns.delete(key);else hiddenColumns.add(key);
      syncColumns();
    });
  }
  $("showAllColumns").addEventListener("click",()=>{hiddenColumns.clear();syncColumns();});
}
function updateHiddenFilters(){
  const count=filterControls().filter(w=>w.selected.size&&!columnVisible(w.key)).length;
  const note=$("hiddenFilters");
  if(note){note.hidden=!count;note.textContent=count===1?"1 aktivt filter i en dold kolumn":count+" aktiva filter i dolda kolumner";}
}
function syncColumns(){
  if(!columns.some(([key])=>columnVisible(key)))hiddenColumns.delete("result");
  const visibleCount=columns.filter(([key])=>columnVisible(key)).length;
  for(const cell of document.querySelectorAll(".tablewrap [data-column]"))cell.hidden=!columnVisible(cell.dataset.column);
  for(const label of document.querySelectorAll("[data-column-choice]")){
    const key=label.dataset.columnChoice,input=label.querySelector("input");
    label.hidden=!columnAvailable(key);input.checked=columnVisible(key);
    input.disabled=visibleCount===1&&input.checked;
  }
  const total=columns.filter(([key])=>columnAvailable(key)).length;
  if($("columnSummary"))$("columnSummary").textContent="Visa kolumner ("+visibleCount+"/"+total+")";
  updateHiddenFilters();
}

const filterWidgets=[];
const filterControls=()=>filterWidgets;
function positionFilter(widget){
  const rect=widget.button.getBoundingClientRect(),gap=6,edge=12;
  const width=Math.min(300,window.innerWidth-2*edge);
  const below=window.innerHeight-rect.bottom-gap-edge,above=rect.top-gap-edge;
  const bottom=below<190&&above>below;
  const room=Math.max(80,bottom?above:below);
  Object.assign(widget.menu.style,{width:width+"px",left:Math.max(edge,Math.min(rect.left,window.innerWidth-width-edge))+"px",top:bottom?"auto":rect.bottom+gap+"px",bottom:bottom?window.innerHeight-rect.top+gap+"px":"auto",maxHeight:Math.min(350,room)+"px"});
}
function initFilters(){
  for(const select of document.querySelectorAll("select[data-filter]")){
    const key=select.dataset.filter,label=select.getAttribute("aria-label");
    const button=document.createElement("button");button.type="button";button.className="filter-trigger";
    button.setAttribute("aria-label",label+" (Alla)");button.setAttribute("aria-expanded","false");
    const menu=document.createElement("div");menu.className="filter-menu";menu.setAttribute("popover","auto");
    menu.setAttribute("role","group");menu.setAttribute("aria-label",label);
    const reset=document.createElement("button");reset.type="button";reset.className="filter-reset";reset.textContent="Alla (rensa val)";
    const options=document.createElement("div");options.className="filter-options";
    menu.append(reset,options);document.body.append(menu);select.replaceWith(button);
    const widget={key,label,button,menu,reset,options,selected:new Set()};
    filterWidgets.push(widget);
    button.popoverTargetElement=menu;
    menu.addEventListener("beforetoggle",e=>{
      const open=e.newState==="open";
      button.setAttribute("aria-expanded",String(open));
      if(open)positionFilter(widget);
    });
    reset.addEventListener("click",()=>{widget.selected.clear();syncFilter(widget);applyFilters();menu.hidePopover();button.focus();});
    options.addEventListener("change",e=>{
      if(!e.target.matches("input[type=checkbox]"))return;
      if(e.target.checked)widget.selected.add(e.target.value);else widget.selected.delete(e.target.value);
      syncFilter(widget);applyFilters();
    });
  }
  window.addEventListener("resize",()=>{for(const w of filterWidgets)if(w.menu.matches(":popover-open"))positionFilter(w);});
  document.addEventListener("scroll",e=>{for(const w of filterWidgets)if(w.menu.matches(":popover-open")&&!w.menu.contains(e.target)){const r=w.button.getBoundingClientRect();if(r.bottom<0||r.top>window.innerHeight)w.menu.hidePopover();else positionFilter(w);}},true);
}
function syncFilter(widget){
  const n=widget.selected.size;
  const label=n===0?"Alla":n===1?([...widget.selected][0].slice(2)||"(Tomt)"):n+" valda";
  widget.button.textContent=label;
  widget.button.title=label;
  widget.button.setAttribute("aria-label",widget.label+" ("+label+")");
  widget.button.classList.toggle("filtered",n>0);
  widget.reset.disabled=n===0;
  for(const input of widget.options.querySelectorAll("input"))input.checked=widget.selected.has(input.value);
}
function refreshFilterOptions(reset=false){
  for(const widget of filterControls()){
    const {key,selected,options}=widget;
    if(reset){selected.clear();if(widget.menu.matches(":popover-open"))widget.menu.hidePopover();}
    const values=[...new Set(rowViews.map(({row})=>filterValue(row,key)))];
    for(const value of selected)if(!values.includes(value.slice(2)))values.push(value.slice(2));
    values.sort((a,b)=>a.localeCompare(b,"sv",{numeric:true,sensitivity:"base"}));
    options.replaceChildren(...values.map(value=>{
      const label=document.createElement("label"),input=document.createElement("input");
      input.type="checkbox";input.value="v:"+value;input.checked=selected.has(input.value);
      label.append(input,document.createTextNode(value||"(Tomt)"));return label;
    }));
    syncFilter(widget);
  }
}
function applyFilters(){
  const controls=filterControls();
  const filters=Object.fromEntries(controls.map(w=>[w.key,[...w.selected]]));
  for(const {row,tr} of rowViews)tr.hidden=!matchesFilters(row,filters);
  if($("clearFilters"))$("clearFilters").disabled=!controls.some(w=>w.selected.size);
  updateHiddenFilters();updateSummary();
}
function updateSummary(){
  const counts={ingen:0,brons:0,silver:0,guld:0,unknown:0};
  const visible=rowViews.filter(({tr})=>!tr.hidden);
  for(const {row} of visible)counts[row.result.level]++;
  $("total").textContent=String(visible.length);
  if($("shown"))$("shown").textContent="Visar "+visible.length+" av "+rowViews.length+" resultat";
  if($("emptyResults"))$("emptyResults").hidden=visible.length!==0;
  $("summary").replaceChildren(...Object.entries(counts).map(([k,v])=>{const box=text("div","", "stat");box.append(text("strong",String(v),"number "+k),text("span",labels[k]));return box;}));
  $("missing").textContent=!visible.length?"":counts.unknown?counts.unknown+" visade resultat kan inte bedömas med nuvarande uppgifter.":"Alla visade resultat kan bedömas.";
}
function draw(){
  $("results").hidden=false;
  $("filename").textContent=current.file.name;
  $("sheetInfo").textContent=current.sheets.map(s=>s.name).join(", ");
  const table=$("rows");table.replaceChildren();rowViews=[];sortState={key:null,direction:1};
  hasNames=current.sheets.some(s=>s.data.some(r=>r.name));
  hasDistricts=current.sheets.some(s=>Boolean(s.map.district));
  hasBadgeScore=current.sheets.some(s=>Boolean(s.map.badgeScore));
  hasBadgeSeries=current.sheets.some(s=>Boolean(s.map.badgeSeries));
  for(const sheet of current.sheets){
    for(const r of sheet.data){
      const tr=document.createElement("tr");tr.dataset.row=r.number;
      const nameCell=text("td",r.name);nameCell.hidden=!hasNames;tr.append(nameCell);
      const result=r.field||r.score;
      for(const value of [r.date,r.competition,r.district||"–",r.discipline,r.group,result,r.series||r.stations||"–",filterValue(r,"badgeScore"),filterValue(r,"badgeSeries")]){tr.append(text("td",value));}
      const maxCell=document.createElement("td");
      if(r.type==="points"){
        const inp=document.createElement("input");inp.type="number";inp.min="1";inp.step="1";inp.inputMode="numeric";inp.placeholder="Saknas";inp.value=r.max;inp.setAttribute("aria-label","Maxpoäng "+r.competition+" "+r.group);
        maxCell.append(inp);
        inp.addEventListener("input",()=>{r.max=inp.value;r.result=scoreResult(r);updateRow(tr,r);updateSummary();});
        inp.addEventListener("change",()=>{refreshFilterOptions();applyFilters();if(sortState.key)applySort();});
      }else maxCell.textContent="–";
      tr.append(maxCell,text("td",r.medal||"–","standard-medal"),text("td","","outcome"),text("td","","reason"));
      tagColumns(tr);updateRow(tr,r);table.append(tr);rowViews.push({row:r,tr});
    }
  }
  syncColumns();syncSort();refreshFilterOptions(true);applyFilters();
}
function updateRow(tr,r){
  const cell=tr.querySelector(".outcome");cell.replaceChildren(text("span",r.result.label,"pill "+r.result.level));
  tr.querySelector(".reason").textContent=r.result.reason;
}
async function select(file){
  if(!file)return;
  const token=++loadToken;current=null;$("results").hidden=true;$("export").disabled=true;
  $("status").textContent="Läser kalkylbladet…";$("status").className="status";
  try{const book=await loadBook(file);if(token!==loadToken)return;current=book;draw();$("status").textContent="Filen har lästs in lokalt."; $("export").disabled=false;}
  catch(e){if(token!==loadToken)return;$("status").textContent=e.message||"Kunde inte läsa filen.";$("status").className="status error";}
}
export function buildBook(book){
    for(const sheet of book.sheets){
      const {xml,header,headerStyle,map,data,headerNumber,path}=sheet;
      let col=sheet.lastCol;
      const hasPoints=data.some(r=>r.type==="points");
      const maxCol=map.max||(hasPoints?++col:0);
      const highestCol=map.highest||++col;
      if(col>16384)throw Error("För många Excel-kolumner.");
      if(maxCol&&!map.max){setCell(xml,header,maxCol,"Maxpoäng",headerStyle);addColumnWidth(xml,maxCol,16);}
      if(!map.highest){setCell(xml,header,highestCol,"Högsta fordring",headerStyle);addColumnWidth(xml,highestCol,25);}
      for(const r of data){
        const groupCell=children(r.row,"c").find(c=>colNum(c.getAttribute("r"))===map.group);
        const style=groupCell?.getAttribute("s")??null;
        if(maxCol&&r.type==="points"){
          const m=toInt(r.max);
          setCell(xml,r.row,maxCol,m!==null&&m>0?m:"",style);
        }
        setCell(xml,r.row,highestCol,r.result.label,style);
      }
      const lastRow=Math.max(...data.map(r=>r.number));
      extendRange(xml,"autoFilter",headerNumber,col,lastRow);
      extendRange(xml,"dimension",headerNumber,col,lastRow);
      book.zip.replace(path,new XMLSerializer().serializeToString(xml));
      sheet.lastCol=col;sheet.map.highest=highestCol;if(maxCol)sheet.map.max=maxCol;
    }
    return book.zip.blob();
}
function exportBook(){
  if(!current)return;
  try{
    const url=URL.createObjectURL(buildBook(current)),a=document.createElement("a");
    a.href=url;a.download=current.file.name.replace(/\.xlsx$/i,"").replace(/_fordringar$/i,"")+"_fordringar.xlsx";
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    $("status").textContent="Kompletterad Excel-fil skapad.";$("status").className="status";
  }catch(e){$("status").textContent=e.message||"Kunde inte skapa filen.";$("status").className="status error";}
}
if(typeof document!=="undefined"){
$("file").addEventListener("change",e=>select(e.target.files[0]));
$("export").addEventListener("click",exportBook);
initFilters();
initColumns();
initSort();
$("clearFilters")?.addEventListener("click",()=>{refreshFilterOptions(true);applyFilters();});
const drop=$("drop");drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("drag");});
drop.addEventListener("dragleave",()=>drop.classList.remove("drag"));
drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("drag");select(e.dataTransfer.files[0]);});

}
