"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const vm=require("node:vm");
const html=readFileSync(join(__dirname,"index.html"),"utf8");
const script=html.split("<script>")[1].split("</script>")[0];
new vm.Script(script);
const {readTable,parseInput,project,makeTable,escapeCell}=vm.runInNewContext(script.split("let output=\"\"")[0]+";({readTable,parseInput,project,makeTable,escapeCell})");

test("detects only one consistent delimiter, including multiline values and BOM",()=>{
  for(const sep of [",",";","\t"]){
    const t=parseInput('\uFEFFName'+sep+'Note\r\nA'+sep+'"x,""y""\r\nz"\r\n',"auto");
    assert.equal(t.delimiter,sep);assert.equal(t.rows[1][1],'x,"y"\nz');
  }
  assert.throws(()=>parseInput("a,b;c\nx,y;z","auto"),/Several/);
  assert.throws(()=>parseInput("a,b\nc","auto"),/infer/);
  assert.equal(parseInput("a\nb","auto").rows.length,2);
  assert.equal(parseInput('"a,b"\n"c,d"',",").rows.length,2);
});
test("invalid quotes, uneven rows and excessive width produce errors",()=>{
  for(const raw of ['a,b\n"hi,x','a\n1"2','a,b\n1','a\n"x"y',",".repeat(200)])assert.throws(()=>readTable(raw));
});
test("export contains only selected columns even beyond preview and preserves order",()=>{
  const rows=[["name","secret","amount"],...Array.from({length:301},(_,i)=>["row"+i,"hidden"+i,String(i)])];
  const out=makeTable(project(rows,[2,0]),"auto");
  assert.match(out.md,/^\| amount \| name \|\n\| ---: \| :--- \|/);
  assert.ok(out.md.includes("row300")); assert.doesNotMatch(out.md,/hidden|secret/);
  assert.throws(()=>project(rows,[]));
});
test("pipes, markup, HTML, escapes and newlines are literal",()=>{
  const value=escapeCell('| * _ ![] ~ \\ <img> &\nnext');
  assert.equal(value,"&#124; &#42; &#95; &#33;&#91;&#93; &#126; &#92; &lt;img&gt; &amp;<br>next");
});
test("independent CSV writer round trips 300 quoted tables",()=>{
  let seed=668;
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  for(let k=0;k<300;k++){
    const sep=[",","\t",";"][rand(3)];
    const width=2+rand(5);
    const table=Array.from({length:2+rand(8)},()=>Array.from({length:width},()=>['a"b','c,d','a\nb','a\tb','中',"",";"][rand(7)]));
    const body=table.map(row=>row.map(x=>'"'+x.replaceAll('"','""')+'"').join(sep)).join("\r\n");
    assert.deepEqual(JSON.parse(JSON.stringify(parseInput(body,"auto").rows)),table);
  }
});
