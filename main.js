const {Plugin, MarkdownView, Notice, Modal} = require('obsidian');
module.exports = class Legendarium extends Plugin {
 async onload(){
 this.fontData=Object.assign({recent:[]},await this.loadData());
 if(!Array.isArray(this.fontData.recent))this.fontData.recent=[];
 const commands=[['copy','Copy glyph or selection',e=>this.copy(e,false)],['cut','Cut glyph or selection',e=>this.copy(e,true)],['paste','Paste at cursor',e=>this.paste(e)],['left','Move one glyph left',e=>this.move(e,-1)],['right','Move one glyph right',e=>this.move(e,1)],['select','Select glyph at cursor',e=>{const r=this.range(e);if(r)e.setSelection(e.offsetToPos(r[0]),e.offsetToPos(r[1]));}],['inspect','Inspect Unicode',e=>{const r=this.range(e);if(r)new Notice(Array.from(e.getValue().slice(...r),c=>'U+'+c.codePointAt(0).toString(16).toUpperCase()).join(' '),7000);}]];
 commands.push(['underline','Toggle underline',e=>this.underline(e)]);
 commands.push(['font','Choose font for glyph or selection',e=>this.fontPicker(e)],['font-last','Apply last font',e=>{const f=this.fontData.recent[0];if(!f)return this.fontPicker(e);this.applyFont(e,this.fontTarget(e),f);}],['font-clear','Remove glyph font',e=>this.applyFont(e,this.fontTarget(e),null)]);
 commands.push(['size','Choose glyph text size',e=>this.sizePicker(e)],['size-up','Increase glyph text size',e=>this.stepSize(e,10)],['size-down','Decrease glyph text size',e=>this.stepSize(e,-10)],['size-clear','Reset glyph text size',e=>this.applyStyle(e,this.fontTarget(e),undefined,null)]);
 for(const [id,name,fn] of commands)this.addCommand({id,name,editorCallback:e=>{try{Promise.resolve(fn(e)).catch(err=>new Notice('Legendarium: '+err.message));}catch(err){new Notice('Legendarium: '+err.message);}}});
 }
 segments(s){if(typeof Intl.Segmenter!=='function')throw Error('Unicode grapheme segmentation unavailable on this device');return Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s));}
 range(e){if(e.somethingSelected()){const a=e.posToOffset(e.getCursor('from')),b=e.posToOffset(e.getCursor('to'));return [a,b];}const s=e.getValue(),p=e.posToOffset(e.getCursor()),g=this.segments(s);const valid=x=>!/^\s+$/u.test(x.segment);let x=g.find(x=>x.index<=p&&p<x.index+x.segment.length&&valid(x));if(!x)x=g.filter(x=>x.index+x.segment.length<=p&&valid(x)).pop();if(!x)x=g.find(x=>x.index>=p&&valid(x));return x?[x.index,x.index+x.segment.length]:null;}
 async write(s){try{await navigator.clipboard.writeText(s);return;}catch(err){const t=document.createElement('textarea');t.value=s;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);try{t.focus();t.select();t.setSelectionRange(0,s.length);if(!document.execCommand('copy'))throw Error('Clipboard denied');}finally{t.remove();}}}
 async copy(e,cut){const r=this.range(e);if(!r)return new Notice('No glyph found');const original=e.getValue(),s=original.slice(...r);await this.write(s);if(cut){if(e.getValue()!==original)return new Notice('Copied; note changed, so cut cancelled');e.replaceRange('',e.offsetToPos(r[0]),e.offsetToPos(r[1]));}new Notice((cut?'Cut: ':'Copied: ')+s);}
 async paste(e){const original=e.getValue(),a=e.getCursor('from'),b=e.getCursor('to');try{const s=await navigator.clipboard.readText();if(e.getValue()!==original)return new Notice('Note changed; paste cancelled');e.replaceRange(s,a,b);}catch(err){const m=new Modal(this.app);m.contentEl.createEl('h3',{text:'Paste from clipboard'});m.contentEl.createEl('p',{text:'Touch and hold the field below and choose Paste.'});const t=m.contentEl.createEl('textarea');t.rows=4;m.contentEl.createEl('button',{text:'Insert'}).onclick=()=>{if(e.getValue()!==original)new Notice('Note changed; paste cancelled');else e.replaceRange(t.value,a,b);m.close();};m.open();}}
 underline(e){
 const r=this.range(e);if(!r)return new Notice('No glyph found');
 const s=e.getValue();let [a,b]=r;let value=s.slice(a,b),replacement;
 if(value.startsWith('<u>')&&value.endsWith('</u>')){replacement=value.slice(3,-4);}
 else if(s.slice(Math.max(0,a-3),a)==='<u>'&&s.slice(b,b+4)==='</u>'){a-=3;b+=4;replacement=value;}
 else {if(/[\r\n]/.test(value))return new Notice('Select a single line to underline');replacement='<u>'+value+'</u>';}
 e.replaceRange(replacement,e.offsetToPos(a),e.offsetToPos(b));
 e.setSelection(e.offsetToPos(a),e.offsetToPos(a+replacement.length));
 new Notice(replacement.startsWith('<u>')?'Underlined':'Underline removed');
 }
 fontTarget(e){
 const r=this.range(e);if(!r)throw Error('No glyph found');
 const original=e.getValue();let [a,b]=r;let value=original.slice(a,b),wrapped=false,font=null,size=null,before='',after='';
 const pattern=/<span style="((?:font-family: '[\p{L}\p{N} ._()+-]+'(?:; font-size: \d+%)?|font-size: \d+%))">([^<>\r\n]*)<\/span>/gu;
 for(const m of original.matchAll(pattern)){
 const start=m.index,end=start+m[0].length,inner=start+m[0].indexOf('>')+1,innerEnd=end-7;
 if((a===start&&b===end)||(a>=inner&&b<=innerEnd)){
 font=m[1].match(/font-family: '([^']+)'/)?.[1]||null;
 size=Number(m[1].match(/font-size: (\d+)%/)?.[1])||null;
 if(a===start&&b===end)value=m[2];else {before=original.slice(inner,a);after=original.slice(b,innerEnd);}
 a=start;b=end;wrapped=true;break;
 }
 }
 if(/[<>\r\n]/.test(value))throw Error('Choose plain glyphs on one line (not HTML tags)');
 return {original,a,b,value,wrapped,font,size,before,after};
 }
 validFont(f){return typeof f==='string'&&f.length<=120&&/^[\p{L}\p{N} ._()+-]+$/u.test(f)&&f.trim().length>0;}
 styleParts(f,z){const styles=[];if(f!==null){if(!this.validFont(f))throw Error('Invalid font family');styles.push(`font-family: '${f}'`);}if(z!==null){if(!Number.isInteger(z)||z<25||z>400)throw Error('Size must be 25–400%');styles.push(`font-size: ${z}%`);}return styles.length?[`<span style="${styles.join('; ')}">`,'</span>']:['',''];}
 applyStyle(e,t,f,z){
 if(e.getValue()!==t.original)return new Notice('Note changed; action cancelled');
 f=f===undefined?t.font:f;z=z===undefined?t.size:z;
 const [prefix,suffix]=this.styleParts(f,z),[oldPrefix,oldSuffix]=this.styleParts(t.font,t.size);
 const left=t.before?oldPrefix+t.before+oldSuffix:'',right=t.after?oldPrefix+t.after+oldSuffix:'';
 e.replaceRange(left+prefix+t.value+suffix+right,e.offsetToPos(t.a),e.offsetToPos(t.b));
 const start=t.a+left.length+prefix.length;e.setSelection(e.offsetToPos(start),e.offsetToPos(start+t.value.length));
 }
 applyFont(e,t,f){this.applyStyle(e,t,f,undefined);}
 stepSize(e,d){const t=this.fontTarget(e);this.applyStyle(e,t,undefined,Math.max(25,Math.min(400,(t.size||100)+d)));}
 sizePicker(e){
 const t=this.fontTarget(e),m=new Modal(this.app);m.titleEl.setText('Choose glyph text size');const root=m.contentEl;
 root.createEl('p',{text:'Relative to your normal note text size. Font and Unicode characters stay unchanged.'});
 const preview=root.createDiv({text:t.value,cls:'legendarium-size-preview'});if(t.font)preview.style.fontFamily=`'${t.font}'`;
 const slider=root.createEl('input',{type:'range'});slider.min='25';slider.max='400';slider.step='1';slider.style.width='100%';
 const num=root.createEl('input',{type:'number'});num.min='25';num.max='400';num.step='1';num.style.width='6em';root.createSpan({text:' %'});
 const set=n=>{slider.value=String(n);num.value=String(n);preview.style.fontSize=n+'%';};set(t.size||100);
 slider.oninput=()=>set(Number(slider.value));num.oninput=()=>{const n=Number(num.value);if(Number.isInteger(n)&&n>=25&&n<=400){slider.value=String(n);preview.style.fontSize=n+'%';}};
 const presets=root.createDiv({cls:'legendarium-font-recent'});for(const n of [25,50,75,100,125,150,200,300,400])presets.createEl('button',{text:n+'%'}).onclick=()=>set(n);
 const apply=z=>{try{this.applyStyle(e,t,undefined,z);m.close();}catch(err){new Notice(err.message);}};
 root.createEl('button',{text:'Apply size',cls:'mod-cta'}).onclick=()=>apply(Number(num.value));root.createEl('button',{text:'Reset size'}).onclick=()=>apply(null);m.open();
 }
 async discoverFonts(){
 const names=new Map();const add=(f)=>{f=String(f||'').trim().replace(/^(['"])(.*)\1$/,'$2');if(this.validFont(f)&&!names.has(f.toLowerCase()))names.set(f.toLowerCase(),f);};
 for(const f of this.fontData.recent)add(f);
 for(const f of this.fontData.custom||[])add(f);
 const scan=rules=>{for(const r of rules||[]){if(r.type===5)add(r.style.getPropertyValue('font-family'));try{if(r.cssRules)scan(r.cssRules);}catch(_){} }};
 for(const sheet of document.styleSheets){try{scan(sheet.cssRules);}catch(_){} }
 try{for(const f of document.fonts)add(f.family);}catch(_){}
 if(typeof window.queryLocalFonts==='function'){try{for(const f of await window.queryLocalFonts())add(f.family);}catch(_){} }
 return [...names.values()];
 }
 fontPicker(e){
 const t=this.fontTarget(e),m=new Modal(this.app);m.titleEl.setText('Choose glyph font');
 const root=m.contentEl;root.addClass('legendarium-picker');
 const input=root.createEl('input',{type:'search',placeholder:'Search fonts…'});input.style.width='100%';
 input.setAttribute('autocorrect','off');input.setAttribute('autocapitalize','none');input.spellcheck=false;
 const status=root.createDiv({cls:'legendarium-font-status'}),list=root.createDiv({cls:'legendarium-font-list'});
 const norm=s=>s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const label=f=>{const a=norm(f);if(a.includes('kpellea'))return 'Kpelle A';if(a.includes('kpelleb'))return 'Kpelle B';return f;};
 const favorites=new Set(Array.isArray(this.fontData.favorites)?this.fontData.favorites:[]);
 let fonts=[],visible=[],closed=false;
 m.onClose=()=>{closed=true;};
 const apply=async f=>{try{if(e.getValue()!==t.original)return new Notice('Note changed; font action cancelled');this.applyFont(e,t,f);this.fontData.recent=[f,...this.fontData.recent.filter(x=>x!==f)].slice(0,30);m.close();await this.saveData(this.fontData);}catch(err){new Notice('Legendarium: '+err.message);}};
 const score=(f,q)=>{const a=norm(f),b=norm(label(f));if(!q)return 0;if(a===q||b===q)return 100;if(a.startsWith(q)||b.startsWith(q))return 80;if(a.includes(q)||b.includes(q))return 60;let i=0;for(const c of a)if(c===q[i])i++;return i===q.length?20:-1;};
 const render=()=>{if(closed)return;const q=norm(input.value);list.empty();visible=fonts.map(f=>({f,s:score(f,q)})).filter(x=>x.s>=0).sort((a,b)=>b.s-a.s||Number(favorites.has(b.f))-Number(favorites.has(a.f))||Number(this.fontData.recent.includes(b.f))-Number(this.fontData.recent.includes(a.f))||a.f.localeCompare(b.f)).map(x=>x.f);status.setText(`${visible.length} matching fonts · Tap to apply`);for(const f of visible.slice(0,150)){const row=list.createDiv({cls:'legendarium-font-row'});const btn=row.createEl('button',{cls:'legendarium-font-choice'});btn.createDiv({text:label(f)});if(label(f)!==f)btn.createDiv({text:f,cls:'legendarium-font-status'});const sample=btn.createDiv({text:t.value,cls:'legendarium-font-sample'});sample.style.fontFamily=`'${f}'`;btn.onclick=()=>apply(f);const star=row.createEl('button',{text:favorites.has(f)?'★':'☆',cls:'legendarium-font-star'});star.setAttribute('aria-label','Toggle favorite '+f);star.onclick=()=>{if(favorites.has(f))favorites.delete(f);else favorites.add(f);this.fontData.favorites=[...favorites];this.saveData(this.fontData).catch(err=>new Notice(err.message));render();};}if(!visible.length)list.createDiv({text:'No matches. Try a shorter search or register a font below.'});};
 input.addEventListener('input',render);input.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&visible.length){ev.preventDefault();apply(visible[0]);}});
 const details=root.createEl('details');details.createEl('summary',{text:'Register a missing font manually'});details.createEl('p',{text:'iOS does not expose every installed font to Obsidian. Add its CSS family once, then search for it anytime.'});const manual=details.createEl('input',{type:'text',placeholder:'Exact CSS font family (one time)'});details.createEl('button',{text:'Register'}).onclick=async()=>{const f=manual.value.trim();if(!this.validFont(f))return new Notice('Invalid font family');this.fontData.custom=[...new Set([...(this.fontData.custom||[]),f])];if(!fonts.some(x=>x.toLowerCase()===f.toLowerCase()))fonts.push(f);await this.saveData(this.fontData);input.value=f;details.open=false;render();};
 m.open();status.setText('Discovering available fonts…');this.discoverFonts().then(found=>{if(closed)return;fonts=[...new Set([...fonts,...found])];render();}).catch(err=>{status.setText('Font discovery failed: '+err.message);});
 }
 move(e,d){const s=e.getValue(),p=e.posToOffset(e.getCursor()),b=[...this.segments(s).map(x=>x.index),s.length];const n=d<0?b.filter(x=>x<p).pop():b.find(x=>x>p);if(n!==undefined)e.setCursor(e.offsetToPos(n));}
};
