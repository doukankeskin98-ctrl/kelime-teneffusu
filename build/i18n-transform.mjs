// The interface is written in Turkish; this step makes every visible sentence translatable while the
// game is built, so the source stays plain Turkish. A sentence is only touched when the catalogue
// (lib/i18n/catalogue.json) knows it. In Turkish the wrapped sentence returns itself.
//  'Kapat'                       → __t("Kapat")
//  `${n}. bölüm`                 → __t("{0}. bölüm",n)
//  <b>{n} bölüm <i>kaldı</i></b> → <b>{__m("{0} bölüm {1}",n,<i>…</i>)}</b>
import ts from 'typescript';

const LETTER=/[A-Za-zÇĞİÖŞÜçğıöşüâîû]/;
const SKIP_ATTRIBUTES=/^(className|id|key|href|src|srcSet|type|role|name|kind|surface|context|scene|item|pose|icon|autoComplete|inputMode|htmlFor|method|rel|target|width|height|style|data-.*|aria-(live|haspopup|current|controls|labelledby|describedby|hidden))$/;
const SKIP_CALLS=/^(querySelector|querySelectorAll|closest|matches|getItem|setItem|removeItem|addEventListener|removeEventListener|getAttribute|setAttribute|removeAttribute|hasAttribute|includes|startsWith|endsWith|indexOf|split|test|match|matchAll|replace|replaceAll|require|import|Event|CustomEvent|createElement|getElementById|add|remove|toggle|contains|has|get|matchMedia|hash|random|getPropertyValue|setProperty|DateTimeFormat|toLocaleString|toLocaleDateString|toLocaleUpperCase|toLocaleLowerCase|localeCompare|deferredGameScreen|registerPlugin)$/;

/** A name the code looks things up by, never something a player reads: {id:'bilmece',title:'Bilmece ustası'}. */
const IDENTITY=/^(id|key|kind|type|href|src|scene|pose|item|art|tab|role)$/;

/** JSX's own rule for text that runs over several lines. */
export function jsxText(raw){
 const lines=raw.replace(/&nbsp;/g,'\u00a0').replace(/&amp;/g,'&').replace(/&quot;/g,'"').split(/\r?\n/);
 if(lines.length===1)return lines[0];
 return lines.map((l,i)=>{let s=l.replace(/\t/g,' ');if(i>0)s=s.replace(/^ +/,'');if(i<lines.length-1)s=s.replace(/ +$/,'');return s;}).filter(Boolean).join(' ');
}
const calleeName=call=>ts.isPropertyAccessExpression(call.expression)?call.expression.name.text:ts.isIdentifier(call.expression)?call.expression.text:call.expression.kind===ts.SyntaxKind.ImportKeyword?'import':'';
const EQUALITY=new Set([ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken,ts.SyntaxKind.EqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsToken,ts.SyntaxKind.InKeyword]);

/** 'equal' is compared with another sentence, so both sides are translated. 'compare' (a key, a case) cannot be. */
function role(node){
 const parent=node.parent;
 if(ts.isImportDeclaration(parent)||ts.isExportDeclaration(parent)||ts.isLiteralTypeNode(parent)||ts.isExternalModuleReference(parent)||ts.isExpressionStatement(parent)||ts.isTaggedTemplateExpression(parent))return 'skip';
 if((ts.isPropertyAssignment(parent)||ts.isPropertySignature(parent)||ts.isMethodDeclaration(parent))&&parent.name===node)return 'compare';
 if(ts.isPropertyAssignment(parent)&&parent.initializer===node&&IDENTITY.test(parent.name.getText()))return 'skip';
 if(ts.isElementAccessExpression(parent)&&parent.argumentExpression===node||ts.isCaseClause(parent))return 'compare';
 if(ts.isBinaryExpression(parent)&&EQUALITY.has(parent.operatorToken.kind))return parent.operatorToken.kind===ts.SyntaxKind.InKeyword?'compare':'equal';
 if((ts.isCallExpression(parent)||ts.isNewExpression(parent))&&parent.arguments?.includes(node)&&SKIP_CALLS.test(calleeName(parent)))return 'skip';
 for(let n=parent;n;n=n.parent){
  if(ts.isJsxAttribute(n))return SKIP_ATTRIBUTES.test(n.name.getText())?'skip':'text';
  if(ts.isJsxExpression(n)&&!ts.isJsxAttribute(n.parent))return 'text';
  if(ts.isStatement(n)||ts.isFunctionLike(n))break;
 }
 return 'text';
}

/** The attribute that keeps a text out of the translation, if that is what does it. */
function skippedBy(node){
 for(let n=node.parent;n;n=n.parent){if(ts.isJsxAttribute(n))return n.name.getText();if(ts.isStatement(n)||ts.isFunctionLike(n))return undefined;}
}

/** Every sentence of a module, outermost first. */
function parse(code,id){return ts.createSourceFile(id,code,ts.ScriptTarget.Latest,true,/x$/.test(id.replace(/\?.*$/,''))?ts.ScriptKind.TSX:ts.ScriptKind.TS);}
function sentence(node){
 if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node)){
  if(!LETTER.test(node.text))return null;
  return {kind:'t',role:role(node),message:node.text,args:[],node,attribute:ts.isJsxAttribute(node.parent)};
 }
 if(ts.isTemplateExpression(node)){
  const message=node.head.text+node.templateSpans.map((s,i)=>`{${i}}`+s.literal.text).join('');
  if(!LETTER.test(message.replace(/\{\d+\}/g,'')))return null;
  return {kind:'t',role:role(node),message,args:node.templateSpans.map(s=>s.expression),node};
 }
 if((ts.isJsxElement(node)||ts.isJsxFragment(node))&&node.children.some(c=>ts.isJsxText(c)&&LETTER.test(c.text))){
  const args=[];let message='';
  for(const child of node.children){
   if(ts.isJsxText(child))message+=jsxText(child.text);
   else if(ts.isJsxExpression(child)){if(!child.expression)continue;message+=`{${args.length}}`;args.push(child.expression);}
   else{message+=`{${args.length}}`;args.push(child);}
  }
  return {kind:args.length?'m':'t',role:'text',message,args,node,children:true};
 }
 return null;
}
export function sentences(code,id){
 const found=[],file=parse(code,id);
 const visit=node=>{const s=sentence(node);if(s)found.push({kind:s.kind,role:s.role,message:s.message.trim(),raw:s.message,jsx:!!s.children,attribute:s.role==='skip'?skippedBy(node):undefined,line:file.getLineAndCharacterOfPosition(node.getStart()).line+1});ts.forEachChild(node,visit);};
 visit(file);return found;
}

export function translateModule(code,id,known){
 const file=parse(code,id);let used=false;
 const text=(from,to)=>code.slice(from,to);
 const print=(node,start,end)=>{// source of [start,end) with every known sentence below `node` replaced
  let out='',at=start;
  const visit=child=>{
   const s=sentence(child);
   if(s&&(s.role==='text'||s.role==='equal')&&known(s.message.trim())){
    used=true;const args=s.args.map(a=>','+wrap(a)).join(''),call=`__${s.kind}(${JSON.stringify(s.message)}${args})`;
    if(s.children){
     const open=child.openingElement??child.openingFragment,close=child.closingElement??child.closingFragment;
     out+=text(at,child.getStart())+print(open,child.getStart(),open.end)+`{${call}}`+text(close.getStart(),close.end);
    }else out+=text(at,child.getStart())+(s.attribute?`{${call}}`:call);
    at=child.end;return;
   }
   ts.forEachChild(child,visit);
  };
  const first=sentence(node);
  if(first&&node.getStart()===start&&node.end===end)visit(node);else ts.forEachChild(node,visit);
  return out+text(at,end);
 };
 // A comma or a bare arrow inside `${…}` or `{…}` needs its own brackets as an argument.
 const wrap=node=>{const body=print(node,node.getStart(),node.end);return ts.isBinaryExpression(node)&&node.operatorToken.kind===ts.SyntaxKind.CommaToken?`(${body})`:body;};
 const body=print(file,0,code.length);
 if(!used)return null;
 // Stay on an existing line so that error positions keep pointing at the source.
 const statements=file.statements;let prologue=0;
 for(const s of statements){if(ts.isExpressionStatement(s)&&ts.isStringLiteral(s.expression))prologue=s.end;else break;}
 return body.slice(0,prologue)+`${prologue?';':''}import {t as __t,m as __m} from '@/lib/i18n/index.ts';`+body.slice(prologue);
}
