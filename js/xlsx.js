// Minimal ZIP / Open XML edit support for ordinary unencrypted .xlsx files.
// Unmodified entries keep their original compressed bytes.
const enc = new TextEncoder(), dec = new TextDecoder();
const u16 = (v, p) => v.getUint16(p, true);
const u32 = (v, p) => v.getUint32(p, true);
const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength);
const MAX_XML = 32 * 1024 * 1024;
const crcTable = Uint32Array.from({length: 256}, (_, n) => {
  for (let k=0;k<8;k++) n=(n&1)?0xedb88320^(n>>>1):n>>>1;
  return n>>>0;
});
function crc32(bytes) {
  let c=0xffffffff;
  for (const b of bytes) c=crcTable[(c^b)&255]^(c>>>8);
  return (c^0xffffffff)>>>0;
}
function assert(ok, message) { if(!ok) throw new Error(message); }
export class XlsxZip {
  constructor(buffer) {
    this.bytes=new Uint8Array(buffer);
    const v=view(this.bytes);
    let end=-1;
    for(let i=this.bytes.length-22;i>=Math.max(0,this.bytes.length-65557);i--) {
      if(u32(v,i)===0x06054b50 && i+22+u16(v,i+20)===this.bytes.length){end=i;break;}
    }
    assert(end>=0,"Filen är inte en giltig .xlsx-fil.");
    assert(u16(v,end+4)===0 && u16(v,end+6)===0,"Delade ZIP-filer stöds inte.");
    const count=u16(v,end+10), offset=u32(v,end+16);
    assert(count<65535 && offset<0xffffffff,"ZIP64 stöds inte.");
    this.entries=new Map();
    let p=offset;
    for(let i=0;i<count;i++){
      assert(p+46<=end && u32(v,p)===0x02014b50,"Ogiltig ZIP-katalog.");
      const flag=u16(v,p+8), method=u16(v,p+10), crc=u32(v,p+16), size=u32(v,p+20), total=u32(v,p+24);
      const n=u16(v,p+28), ex=u16(v,p+30), comment=u16(v,p+32), local=u32(v,p+42);
      assert((flag&1)===0,"Krypterade Excel-filer stöds inte.");
      assert(size<0xffffffff && total<0xffffffff && local<0xffffffff,"ZIP64 stöds inte.");
      assert(p+46+n+ex+comment<=end && local+30<=offset && u32(v,local)===0x04034b50,"Ogiltig ZIP-post.");
      const name=dec.decode(this.bytes.subarray(p+46,p+46+n));
      const start=local+30+u16(v,local+26)+u16(v,local+28);
      assert(start+size<=offset && !this.entries.has(name),"Ogiltig ZIP-post.");
      this.entries.set(name,{name,method,crc,total,data:this.bytes.subarray(start,start+size),time:u16(v,p+12),date:u16(v,p+14),external:u32(v,p+38)});
      p+=46+n+ex+comment;
    }
  }
  async text(name) {
    const e=this.entries.get(name);
    assert(e, "Excel-filen saknar "+name+".");
    assert(e.total<=MAX_XML,"Excel-filen är för stor för säker XML-bearbetning.");
    let bytes=e.data;
    if(e.method===8) {
      assert(typeof DecompressionStream==="function","Webbläsaren stöder inte ZIP-komprimering. Använd en aktuell webbläsare.");
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const reader=stream.getReader(); let chunks=[],size=0;
      try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;assert(size<=MAX_XML,"Excel-filen är för stor.");chunks.push(value);}}
      finally{await reader.cancel().catch(()=>{});}
      bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
    } else assert(e.method===0,"ZIP-komprimeringen stöds inte.");
    assert(bytes.length===e.total && crc32(bytes)===e.crc,"Skadad ZIP-post: "+name);
    return dec.decode(bytes);
  }
  replace(name,text) {
    const e=this.entries.get(name);
    assert(e,"Kan inte ersätta saknad XML-del.");
    const data=enc.encode(text);
    this.entries.set(name,{...e,method:0,data,total:data.length,crc:crc32(data)});
  }
  blob() {
    const files=[],central=[];let offset=0,centralSize=0;
    for(const e of this.entries.values()){
      const name=enc.encode(e.name), lh=new Uint8Array(30), lv=view(lh);
      lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(8,e.method,true);
      lv.setUint16(10,e.time,true);lv.setUint16(12,e.date,true);lv.setUint32(14,e.crc,true);lv.setUint32(18,e.data.length,true);lv.setUint32(22,e.total,true);lv.setUint16(26,name.length,true);
      files.push(lh,name,e.data);
      const ch=new Uint8Array(46),cv=view(ch);
      cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(10,e.method,true);
      cv.setUint16(12,e.time,true);cv.setUint16(14,e.date,true);cv.setUint32(16,e.crc,true);cv.setUint32(20,e.data.length,true);cv.setUint32(24,e.total,true);
      cv.setUint16(28,name.length,true);cv.setUint32(38,e.external,true);cv.setUint32(42,offset,true);
      central.push(ch,name);centralSize+=ch.length+name.length;offset+=lh.length+name.length+e.data.length;
    }
    assert(offset+centralSize<0xffffffff,"Resultatfilen är för stor.");
    const end=new Uint8Array(22),v=view(end);
    v.setUint32(0,0x06054b50,true);v.setUint16(8,this.entries.size,true);v.setUint16(10,this.entries.size,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
    return new Blob([...files,...central,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }
}
export const children=(el,name)=>Array.from(el?.children??[]).filter(n=>n.localName===name);
export const first=(el,name)=>children(el,name)[0];
export const descendants=(el,name)=>Array.from(el.getElementsByTagNameNS("*",name));
export function parseXML(text) {
  assert(!/<!DOCTYPE/i.test(text),"XML med externa deklarationer stöds inte.");
  const doc=new DOMParser().parseFromString(text,"application/xml");
  assert(!doc.querySelector("parsererror"),"Excel-filen innehåller ogiltig XML.");
  return doc;
}
export function colNum(ref){let n=0;for(const c of String(ref).match(/^[A-Z]+/i)?.[0].toUpperCase()??"")n=n*26+c.charCodeAt(0)-64;return n;}
export function colName(n){let out="";while(n>0){n--;out=String.fromCharCode(65+n%26)+out;n=Math.floor(n/26);}return out;}
export function resolvePart(base,target){
  const paths=target.startsWith("/")?[]:base.split("/").slice(0,-1);
  for(const p of target.replace(/^\//,"").split("/")){if(p==="..")paths.pop();else if(p&&p!==".")paths.push(p);}
  return paths.join("/");
}
export function getCellValue(c,strings){
  if(!c)return "";
  const type=c.getAttribute("t"), v=first(c,"v")?.textContent??"";
  if(type==="s")return strings[Number(v)]??"";
  if(type==="inlineStr")return descendants(c,"t").map(t=>t.textContent).join("");
  if(type==="e")return "";
  return v;
}
function create(doc,name){const root=doc.documentElement;return doc.createElementNS(root.namespaceURI,root.prefix?root.prefix+":"+name:name);}
export function setCell(doc,row,col,value,style=null){
  const num=Number(row.getAttribute("r")), ref=colName(col)+num;
  let c=children(row,"c").find(c=>colNum(c.getAttribute("r"))===col);
  if(!c){c=create(doc,"c");c.setAttribute("r",ref);const next=children(row,"c").find(e=>colNum(e.getAttribute("r"))>col);row.insertBefore(c,next??null);}
  if(style!==null)c.setAttribute("s",style);
  c.replaceChildren();c.removeAttribute("t");
  if(typeof value==="number"){const v=create(doc,"v");v.textContent=String(value);c.append(v);}
  else {c.setAttribute("t","inlineStr");const i=create(doc,"is"),t=create(doc,"t");t.textContent=String(value??"");i.append(t);c.append(i);}
  const spans=row.getAttribute("spans");if(spans)row.removeAttribute("spans");
}
export function addColumnWidth(doc,col,width){
  const root=doc.documentElement;let cols=first(root,"cols");
  if(!cols){cols=create(doc,"cols");root.insertBefore(cols,first(root,"sheetData"));}
  const existing=children(cols,"col").find(c=>Number(c.getAttribute("min"))<=col&&Number(c.getAttribute("max"))>=col);
  if(existing){if(Number(existing.getAttribute("min"))===col&&Number(existing.getAttribute("max"))===col){existing.setAttribute("width",width);existing.setAttribute("customWidth","1");}return;}
  const c=create(doc,"col");c.setAttribute("min",col);c.setAttribute("max",col);c.setAttribute("width",width);c.setAttribute("customWidth","1");
  cols.insertBefore(c,children(cols,"col").find(e=>Number(e.getAttribute("min"))>col)??null);
}
export function extendRange(doc,name,headerRow,lastColumn,lastRow){
  const el=first(doc.documentElement,name);if(!el)return;
  const [start,end=start]=String(el.getAttribute("ref")??"").split(":");
  if(!/^[A-Z]+\d+$/i.test(start)||!end)return;
  if(name==="autoFilter"&&Number(start.match(/\d+$/)?.[0])!==headerRow)return;
  const col=Math.max(colNum(end),lastColumn), row=Math.max(Number(end.match(/\d+$/)?.[0]??0),lastRow);
  el.setAttribute("ref",start+":"+colName(col)+row);
}
