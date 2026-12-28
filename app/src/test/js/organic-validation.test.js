const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const file = 'app/src/main/assets/site/js/organic.js';
let source = fs.readFileSync(file, 'utf8');
source = source.replace("  const root=document.getElementById('organic-visualizer');if(!root)return;", "  globalThis.organicTest={compounds,parse,layout,draw,chooseCompound,searchResults,subscript,condensedFontSize};const root=document.getElementById('organic-visualizer');if(!root)return;");
const context = { document: { getElementById: () => null }, console, Map, Set, Math, String, Object, Array };
vm.runInNewContext(source, context);
const { compounds, layout, draw, chooseCompound, searchResults, subscript, condensedFontSize } = context.organicTest;
const atomValence = { C: 4, H: 1, O: 2, N: 3, F: 1, Cl: 1, Br: 1, I: 1, S: 2, P: 3 };
const find = name => compounds.find(m => m.name === name || m.iupac.toLowerCase() === name.toLowerCase() || m.sourceName === name);

test('database formulas, valencies, masses, and connectivity validate', () => {
  assert.equal(compounds.length, 210);
  for (const m of compounds) {
    assert.equal(m.formula, m.expectedFormula, `${m.name}: formula`);
    assert.ok(m.condensed, `${m.name}: condensed formula`);
    const seen = new Set([0]), queue = [0];
    while (queue.length) for (const [j] of m.graph.adj[queue.shift()]) if (!seen.has(j)) { seen.add(j); queue.push(j); }
    assert.equal(seen.size, m.graph.atoms.length, `${m.name}: connected graph`);
    for (let i = 0; i < m.graph.atoms.length; i++) {
      const order = m.graph.adj[i].reduce((sum, [, bond]) => sum + bond, 0) + m.graph.hydrogens[i];
      assert.equal(order, atomValence[m.graph.atoms[i].el], `${m.name}: valence at atom ${i}`);
    }
    const calculatedMass = Object.entries(m.counts).reduce((sum, [el, count]) => sum + ({ C:12.011,H:1.008,O:15.999,N:14.007,F:18.998,Cl:35.45,Br:79.904,I:126.904,S:32.06,P:30.974 }[el] || 0) * count, 0);
    assert.ok(Math.abs(calculatedMass - m.mass) < 1e-8, `${m.name}: mass`);
    const expanded = draw(m, 'expanded');
    assert.equal((expanded.match(/<text /g) || []).length, m.graph.atoms.length + m.graph.hydrogens.reduce((a,b)=>a+b,0), `${m.name}: expanded atoms`);
    const renderedBondCount=m.graph.bonds.reduce((sum,b,index)=>sum+(b[2]===1.5?(index%2===0?2:1):b[2]),0)+m.graph.hydrogens.reduce((a,b)=>a+b,0);
    assert.equal((expanded.match(/<line /g) || []).length, renderedBondCount, `${m.name}: expanded bonds`);
  }
});

test('carboxylic acid and selected regression graphs retain their required bonds', () => {
  for (const [name, carbons] of [['Methanoic acid',1],['Ethanoic acid',2],['Propanoic acid',3],['Butanoic acid',4],['Pentanoic acid',5]]) {
    const m=find(name), g=m.graph;
    assert.equal(m.counts.C, carbons, `${name}: carbon count`);
    const carbonyl=g.atoms.findIndex((a,i)=>a.el==='C'&&g.adj[i].filter(([j])=>g.atoms[j].el==='O').length===2);
    assert.notEqual(carbonyl,-1,`${name}: carbonyl carbon`);
    const oxygens=g.adj[carbonyl].filter(([j])=>g.atoms[j].el==='O');
    assert.deepEqual(Array.from(oxygens,( [,order])=>order).sort(),[1,2],`${name}: carbonyl and hydroxyl bonds`);
    assert.equal(g.adj[carbonyl].filter(([j])=>g.atoms[j].el==='C').length,carbons===1?0:1,`${name}: terminal carboxyl carbon`);
    const hydroxyl=oxygens.find(([,order])=>order===1)[0];
    assert.equal(g.hydrogens[hydroxyl],1,`${name}: hydroxyl hydrogen`);
    assert.equal(g.atoms.filter(a=>a.el==='O').length, 2, `${name}: both oxygens`);
    assert.equal(g.bonds.length, g.atoms.length - 1, `${name}: connected acid graph`);
  }
  const butanone=find('Butan-2-one').graph,ketoneC=butanone.atoms.findIndex((a,i)=>a.el==='C'&&butanone.adj[i].some(([j,o])=>butanone.atoms[j].el==='O'&&o===2));
  assert.equal(butanone.adj[ketoneC].filter(([j])=>butanone.atoms[j].el==='C').length,2,'butan-2-one internal carbonyl');
  const ester=find('Methyl ethanoate').graph,esterC=ester.atoms.findIndex((a,i)=>a.el==='C'&&ester.adj[i].some(([j,o])=>ester.atoms[j].el==='O'&&o===2));
  assert.equal(ester.adj[esterC].filter(([j])=>ester.atoms[j].el==='O').length,2,'ester carbonyl and linking oxygen');
  const benzene=find('Benzene').graph;assert.equal(benzene.atoms.length,6);assert.equal(benzene.bonds.filter(b=>b[2]===2).length,3);assert.ok(benzene.bonds.every(([a,b])=>benzene.adj[a].some(([j])=>j===b)));
  for (const name of ['Butan-2-one','Methyl ethanoate','Propan-1-ol','Propan-2-ol','Ethanal','But-1-ene','But-1-yne','Benzene','Phenol','Aniline']) assert.ok(find(name), `${name}: regression entry`);
});


test('C9 library coverage, familiar names, search aliases, and positional isomers',()=>{
  const expected={'Alkanes':[1,9],'Alkenes':[2,9],'Alkynes':[2,9],'Alcohols':[1,9],'Aldehydes':[1,9],'Ketones':[3,9],'Carboxylic Acids':[1,9],'Esters':[2,9],'Ethers':[2,9],'Amines':[1,9],'Amides':[1,9],'Haloalkanes':[1,9],'Cyclic Compounds':[3,9]};
  for(const [category,[min,max]] of Object.entries(expected)){const counts=new Set(compounds.filter(m=>m.category===category).map(m=>m.counts.C));for(let c=min;c<=max;c++)assert.ok(counts.has(c),category+' has C'+c)}
  for(const [query,names] of [['butanol',['1-Butanol','2-Butanol']],['pentanol',['1-Pentanol','2-Pentanol','3-Pentanol']],['butene',['1-Butene','2-Butene']],['butyne',['1-Butyne','2-Butyne']],['hexanol',['1-Hexanol','2-Hexanol','3-Hexanol']]])for(const name of names)assert.ok(searchResults(query,'All').some(m=>m.name===name),query+' finds '+name);
  for(const [name,iupac] of [['1-Butanol','butan-1-ol'],['2-Butanol','butan-2-ol'],['1-Butene','but-1-ene'],['2-Butene','but-2-ene']])assert.equal(find(name).iupac,iupac);
  assert.notDeepEqual(find('1-Butanol').smiles,find('2-Butanol').smiles);assert.notDeepEqual(find('1-Butene').smiles,find('2-Butene').smiles);
  assert.ok(find('2-Butanol').condensed.includes('O'));assert.ok(find('2-Butene').condensed.includes('='));
});


test('expanded and skeletal renderers support representative C9 and positional structures',()=>{
  for(const name of ['1-Nonene','4-Nonyne','3-Nonanol','Nonanal','4-Nonanone','Nonanoic acid','Butyl pentanoate','ButoxyPentane','Nonan-1-amine','Nonanamide','1-Chlorononane','Propylbenzene','Cyclononane']){const m=find(name);assert.ok(m,name+' exists');assert.match(draw(m,'expanded'),/<svg[\s\S]*<\/svg>/);assert.match(draw(m,'skeletal'),/<svg[\s\S]*<\/svg>/);assert.ok(m.condensed,name+' condensed representation')}
  assert.ok(searchResults('C\u2084H\u2081\u2080O','All').some(m=>m.name==='1-Butanol'),'subscripted formula search');
});


test('recent condensed formulas are compact while graph data and IUPAC names stay correct',()=>{
  const expected=[['1-Heptene','hept-1-ene','CH2=CH(CH2)4CH3'],['1-Heptyne','hept-1-yne','HC\u2261C(CH2)4CH3'],['3-Pentanol','pentan-3-ol','CH3CH2CH(OH)CH2CH3'],['2-Octanone','octan-2-one','CH3CO(CH2)5CH3'],['Octanal','octanal','CH3(CH2)6CHO'],['Octanoic Acid','octanoic acid','CH3(CH2)6COOH'],['Propyl Butanoate','propyl butanoate','CH3(CH2)2COO(CH2)2CH3'],['1-PropoxyButane','1-propoxybutane','CH3(CH2)2O(CH2)3CH3'],['1-Octanamine','octan-1-amine','CH3(CH2)7NH2'],['Octanamide','octanamide','CH3(CH2)6CONH2'],['1-Chlorononane','1-chlorononane','CH3(CH2)8Cl']];
  for(const [name,iupac,condensed] of expected){const m=find(name);assert.ok(m,name+' exists');assert.equal(m.iupac,iupac,name+' IUPAC');assert.equal(m.condensed,condensed,name+' condensed');}
  assert.equal(find('1-Hexene').condensed,'CH2=CH(CH2)3CH3');assert.equal(find('1-Hexyne').condensed,'HC\u2261C(CH2)3CH3');assert.equal(new Set(compounds.map(m=>m.smiles)).size,compounds.length,'no exact duplicate structures');assert.match(subscript(find('1-Heptene').condensed),/CH<sub>2<\/sub>/,'UI applies subscript formatting');assert.ok(compounds.every(m=>/^[A-Z0-9]/.test(m.name)&&Array.isArray(m.aliases)),'display and alias fields are available for each record');assert.match(fs.readFileSync('app/src/main/assets/site/css/organic.css','utf8'),/\.org-condensed span \{[^}]*max-width:100%[^}]*white-space:nowrap/);
});

test('friendly names, exact IUPAC names, and aliases cover branched unsaturated isomers',()=>{
  for(const [friendly,iupac] of [['3-Methylbutene','3-methylbut-1-ene'],['3-Methylbutyne','3-methylbut-1-yne'],['2-Methylpropene','2-methylprop-1-ene'],['2-Octanone','octan-2-one'],['1-PropoxyButane','1-propoxybutane'],['1-Butanol','butan-1-ol'],['2-Butanol','butan-2-ol']]){const m=find(friendly);assert.ok(m,friendly);assert.equal(m.name,friendly);assert.equal(m.iupac,iupac);}assert.ok(!compounds.some(m=>m.name==='3-Methyl-1-butyne'));
  for(const [query,name] of [['butanol','1-Butanol'],['1-butanol','1-Butanol'],['butan-1-ol','1-Butanol'],['butene','1-Butene'],['butyne','1-Butyne'],['methylbutene','3-Methylbutene'],['3-methylbutene','3-Methylbutene'],['3-methylbut-1-ene','3-Methylbutene'],['methylbutyne','3-Methylbutyne'],['3-methylbutyne','3-Methylbutyne'],['3-methylbut-1-yne','3-Methylbutyne']])assert.ok(searchResults(query,'All').some(m=>m.name===name),query+' finds '+name);
});

test('dark mode is the fresh-install default and explicit saved theme remains authoritative',()=>{
  const root='app/src/main/assets/site';for(const page of ['index.html','organic-structures.html','organic-properties.html'])assert.match(fs.readFileSync(root+'/'+page,'utf8'),/localStorage\.getItem\('defaultNewTheme'\)\|\|'dark'/,page+' early theme default');
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):e.name.endsWith('.html')?[dir+'/'+e.name]:[]);const themed=walk(root).filter(p=>fs.readFileSync(p,'utf8').includes("localStorage.getItem('defaultNewTheme')||'dark'"));assert.equal(themed.length,142,'all pages use the dark fresh-install fallback');
  const bundle=fs.readFileSync(root+'/js/htmlJS.2720498c.js','utf8');assert.match(bundle,/function systemTheme\(\)\{return \"dark\"\}/);assert.match(bundle,/localStorage\.setItem\(\"defaultNewTheme\",e\)/);assert.match(bundle,/localStorage\.getItem\(\"defaultNewTheme\"\)\)\|\|systemTheme\(\)/);
});


test('condensed formula sizing stays one line and only shrinks when required',()=>{
  assert.equal(condensedFontSize(140,250,30),30,'short formula keeps normal size');assert.ok(condensedFontSize(420,250,30)<30,'long formula shrinks');assert.equal(condensedFontSize(420,250,30),17.857142857142858);assert.equal(condensedFontSize(900,250,30),25/3,'scales below any overflow: no floor that allows clipping');
  const css=fs.readFileSync('app/src/main/assets/site/css/organic.css','utf8');assert.match(css,/\.org-condensed span \{[^}]*white-space:nowrap/);assert.match(css,/\.org-condensed span \{[^}]*max-width:100%/);
});

test('affected ester, diamine, and aromatic graphs have correct valencies and substitution',()=>{
  const ester=find('Ethyl propanoate');assert.equal(ester.formula,'C5H10O2');assert.equal(ester.smiles,'CCC(=O)OCC');const carbonyl=ester.graph.atoms.findIndex((a,i)=>a.el==='C'&&ester.graph.adj[i].some(([j,o])=>ester.graph.atoms[j].el==='O'&&o===2));assert.deepEqual(Array.from(ester.graph.adj[carbonyl].filter(([j])=>ester.graph.atoms[j].el==='O'),([,o])=>o).sort(),[1,2]);
  const diamine=find('Propan-1,2-diamine');assert.equal(diamine.formula,'C3H10N2');assert.equal(diamine.graph.atoms.filter(a=>a.el==='N').length,2);assert.equal(diamine.condensed,'H2NCH2CH(NH2)CH3');
  for(const [name,locants] of [['o-xylene',[1,2]],['m-xylene',[1,3]],['p-xylene',[1,4]]]){const m=find(name),ring=m.graph.atoms.map((a,i)=>a.aromatic?i:-1).filter(i=>i>=0);assert.equal(m.formula,'C8H10');assert.equal(ring.length,6);assert.equal(m.graph.atoms.filter(a=>a.el==='C'&&!a.aromatic).length,2);assert.equal(m.condensed,'C6H4(CH3)2');assert.equal(m.graph.bonds.filter(b=>b[2]===2).length,3);const substituted=ring.filter(i=>m.graph.adj[i].some(([j])=>!m.graph.atoms[j].aromatic)),queue=[[substituted[0],0]],seen=new Set([substituted[0]]);let distance=-1;while(queue.length){const [at,d]=queue.shift();if(at===substituted[1]){distance=d;break}for(const [j] of m.graph.adj[at])if(ring.includes(j)&&!seen.has(j)){seen.add(j);queue.push([j,d+1])}}assert.equal(distance,locants[1]===2?1:locants[1]===3?2:3,name+' substitution spacing');}
});

test('aromatic substituents are laid outward and remain spatially separated',()=>{
  for(const name of ['Benzene','Toluene','o-xylene','m-xylene','p-xylene','Ethylbenzene','Phenol','Aniline','Chlorobenzene']){const m=find(name),xy=layout(m.graph),ring=m.graph.atoms.map((a,i)=>a.aromatic?i:-1).filter(i=>i>=0),cx=ring.reduce((a,i)=>a+xy[i][0],0)/ring.length,cy=ring.reduce((a,i)=>a+xy[i][1],0)/ring.length;assert.equal(ring.length,6,name+' ring size');for(const i of ring)for(const [j] of m.graph.adj[i])if(!m.graph.atoms[j].aromatic){const rx=xy[i][0]-cx,ry=xy[i][1]-cy,sx=xy[j][0]-xy[i][0],sy=xy[j][1]-xy[i][1];assert.ok(rx*sx+ry*sy>0,name+' substituent extends outward')}}
  for(const name of ['Ethyl propanoate','Propan-1,2-diamine','Benzene','Toluene','o-xylene','m-xylene','p-xylene']){const svg=draw(find(name),'expanded'),labels=[...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"/g)].map(x=>[+x[1],+x[2]]);for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)assert.ok(Math.hypot(labels[i][0]-labels[j][0],labels[i][1]-labels[j][1])>12,name+' expanded labels do not overlap')}
});


test('naphthalene, biphenyl, and cyclohexyl condensed records are distinct and correct',()=>{
  const expected=[['Naphthalene','C10H8','C10H8',128.174],['Biphenyl','C12H10','C6H5-C6H5',154.212]];for(const [name,formula,condensed,mass] of expected){const m=find(name);assert.equal(m.formula,formula);assert.equal(m.condensed,condensed);assert.ok(Math.abs(m.mass-mass)<.02);assert.match(draw(m,'expanded'),/<svg[\s\S]*<\/svg>/);assert.match(draw(m,'skeletal'),/<svg[\s\S]*<\/svg>/);const xy=layout(m.graph);for(const [a,b] of m.graph.bonds)assert.ok(Math.abs(Math.hypot(xy[a][0]-xy[b][0],xy[a][1]-xy[b][1])-56)<.01,name+' bond length')}
  const n=find('Naphthalene'),b=find('Biphenyl');assert.equal(n.graph.atoms.length,10);assert.equal(n.counts.H,8);assert.equal(n.graph.bonds.length,11);assert.equal(n.graph.adj.filter(x=>x.length===3).length,2);assert.equal(b.graph.atoms.length,12);assert.equal(b.counts.H,10);assert.equal(b.graph.bonds.length,13);assert.notEqual(n.smiles,b.smiles);
  const methyl=find('Methylcyclohexane');assert.equal(methyl.formula,'C7H14');assert.equal(methyl.condensed,'CH3-C6H11');assert.equal(methyl.graph.atoms.length,7);assert.ok(!compounds.some(m=>/fused aromatic rings|cyclic ketone|cyclo-C/i.test(m.condensed)));
});

test('new Organic Structures session defaults to Condensed with a Choose one placeholder',()=>{
  assert.match(source,/let selected=null,mode='condensed'/);
  assert.match(source,/<option value="">Choose one<\/option>/);
  assert.match(source,/Select a compound to view its structure\./);
});

test('search auto-selection chooses first match, clear preserves valid selection, and empty results clear it',()=>{
  const [first,second]=compounds;
  assert.equal(chooseCompound([first,second],null,true),first);
  assert.equal(chooseCompound([first,second],second,true),first);
  assert.equal(chooseCompound([first,second],second,false),second);
  assert.equal(chooseCompound([],second,true),null);
  assert.equal(chooseCompound([first,second],null,false),null);
});

test('search is global, category lists sort by carbon count then IUPAC name',()=>{
  assert.ok(searchResults('ethanol','Alkanes').some(m=>m.name==='Ethanol'));
  assert.ok(searchResults('benzene','Alcohols').some(m=>m.name==='Benzene'));
  assert.ok(searchResults('ethanoicacid','Ketones').some(m=>m.name==='Ethanoic Acid'));
  for(const [category] of [['Alkanes'],['Alkenes'],['Alcohols'],['Carboxylic Acids']]){
    const items=searchResults('',category);
    for(let i=1;i<items.length;i++){
      assert.ok(items[i-1].counts.C<=items[i].counts.C,`${category}: carbon order`);
      if(items[i-1].counts.C===items[i].counts.C)assert.ok(items[i-1].iupac.localeCompare(items[i].iupac)<=0,`${category}: IUPAC tiebreak`);
    }
  }
});

test('Quantum Numbers stripes all ten global rows without shading merged columns',()=>{
  const css=fs.readFileSync('app/src/main/assets/site/css/quantum-numbers.css','utf8');
  const html=fs.readFileSync('app/src/main/assets/site/quantum-numbers.html','utf8');
  assert.match(css,/\.quantum-table thead th\s*\{[^}]*background: var\(--card-bg-color\)/s);
  assert.match(css,/tbody tr:nth-child\(odd\) td:not\(\.quantum-merged\)/);
  assert.match(css,/tbody tr:nth-child\(even\) td:not\(\.quantum-merged\)/);
  assert.doesNotMatch(css,/tbody tr:nth-child\((?:odd|even)\) td:nth-child/);
  const body=html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/)?.[1]||'';
  assert.equal((body.match(/<tr>/g)||[]).length,10);
  for(const span of [1,2,3,4])assert.ok(html.includes(`rowspan='${span}'`));
});

test('ordinary alkane backbones zigzag from the molecular graph', () => {
  for (const [name, expected] of [['Ethane',1],['Propane',2],['Butane',3],['Pentane',4],['Hexane',5]]) {
    const points=layout(find(name).graph);
    assert.equal(points.length,expected+1);
    for(let i=1;i<points.length-1;i++) assert.notEqual(points[i][1],points[i+1][1],`${name}: alternating backbone`);
  }
});

test('condensed and formula data avoid Unicode sub/superscript glyphs that Android WebView renders blank',()=>{
  const subSup=/[\u2070-\u209F]/;
  for(const m of compounds){assert.doesNotMatch(m.condensed,subSup,m.name+': condensed');assert.doesNotMatch(m.formula,subSup,m.name+': formula')}
  const bohr=fs.readFileSync('app/src/main/assets/site/js/bohr-orbit-properties.js','utf8');
  assert.doesNotMatch(bohr,/× 10[\u2070-\u209F]/,'bohr exponent uses <sup> markup');
  assert.doesNotMatch(bohr,/[\u2080-\u2089\u208A\u208B\u2091\u2099]/,'bohr formulas use <sub> markup');
  const props=fs.readFileSync('app/src/main/assets/site/organic-properties.html','utf8');
  assert.doesNotMatch(props,/[\u2070-\u209F]/,'organic properties tables use <sub>/<sup> markup');
  const page=fs.readFileSync('app/src/main/assets/site/organic-structures.html','utf8');
  assert.doesNotMatch(page,/[\u2070-\u209F]/);
  const css=fs.readFileSync('app/src/main/assets/site/css/organic.css','utf8');
  assert.match(css,/\.org-stage \{[^}]*min-width:0/,'stage never expands past its card');
  assert.match(css,/\.org-condensed \{[^}]*min-width:0/);
  assert.match(source,/fonts\.ready/,'condensed refits after the bundled font finishes loading');
  assert.match(source,/ResizeObserver\(\(\)=>\{if\(!selected\)return;if\(mode==='condensed'\)\{fitCondensed\(\)\}/,'condensed refits on layout changes');
});
