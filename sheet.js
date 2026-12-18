// Read standard, unencrypted XLSX workbooks locally. Only the first worksheet is used.
async function workbookRows(file){
 const buf=await file.arrayBuffer(),v=new DataView(buf),bytes=new Uint8Array(buf),decode=new TextDecoder(),files=new Map();
 let end=bytes.length-22;while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--;
 if(end<0)throw Error('Tệp XLSX không hợp lệ.');
 let pos=v.getUint32(end+16,true);
 for(let i=0;i<v.getUint16(end+10,true);i++){
 const len=v.getUint16(pos+28,true),name=decode.decode(bytes.slice(pos+46,pos+46+len));
 files.set(name,{method:v.getUint16(pos+10,true),size:v.getUint32(pos+20,true),at:v.getUint32(pos+42,true)});
 pos+=46+len+v.getUint16(pos+30,true)+v.getUint16(pos+32,true);
 }
 async function xml(name){const f=files.get(name);if(!f)throw Error('Thiếu thành phần Excel: '+name);
 const start=f.at+30+v.getUint16(f.at+26,true)+v.getUint16(f.at+28,true),data=new Blob([bytes.slice(start,start+f.size)]);
 const src=f.method===0?await data.text():await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
 return new DOMParser().parseFromString(src,'application/xml')}
 const shared=files.has('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).getElementsByTagName('si')].map(x=>x.textContent):[];
 const book=await xml('xl/workbook.xml'),rid=book.getElementsByTagName('sheet')[0].getAttribute('r:id');
 const rel=[...(await xml('xl/_rels/workbook.xml.rels')).getElementsByTagName('Relationship')].find(x=>x.getAttribute('Id')===rid);
 const path=new URL(rel.getAttribute('Target'),'https://local/xl/workbook.xml').pathname.slice(1),doc=await xml(path);
 let out=[];for(const row of doc.getElementsByTagName('row')){
 let cells=[];for(const cell of row.getElementsByTagName('c')){const letters=cell.getAttribute('r').match(/^[A-Z]+/)[0];let col=0;for(const c of letters)col=col*26+c.charCodeAt(0)-64;
 let val=cell.getElementsByTagName('v')[0]?.textContent||'',type=cell.getAttribute('t');cells[col-1]=type==='s'?shared[Number(val)]:type==='inlineStr'?cell.textContent:val;}
 out[Number(row.getAttribute('r'))-1]=cells;}return out;
}
function csvRows(src){src=src.replace(/^\uFEFF/,'');const sep=(src.split(/\r?\n/)[0].match(/;/g)||[]).length>(src.split(/\r?\n/)[0].match(/,/g)||[]).length?';':',';
 let rows=[],row=[],val='',inside=false;for(let i=0;i<src.length;i++){const c=src[i];if(c==='"'){if(inside&&src[i+1]==='"'){val+='"';i++}else inside=!inside}
 else if(!inside&&c===sep){row.push(val);val=''}else if(!inside&&/[\r\n]/.test(c)){if(c==='\r'&&src[i+1]==='\n')i++;row.push(val);rows.push(row);row=[];val=''}else val+=c}
 if(inside)throw Error('CSV thiếu dấu ngoặc kép đóng.');row.push(val);rows.push(row);return rows}
function download(name,data,type){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function csvExport(name,rows){download(name,'\uFEFF'+rows.map(row=>row.map(x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')}
// SpreadsheetML preserves codes and telephone numbers as text in Microsoft Excel.
function excelExport(rows){const encode=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 download('Bien-ban-JORGER.xml','<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Biên bản"><Table>'+rows.map(r=>'<Row>'+r.map(x=>'<Cell><Data ss:Type="String">'+encode(x)+'</Data></Cell>').join('')+'</Row>').join('')+'</Table></Worksheet></Workbook>','application/xml')}
