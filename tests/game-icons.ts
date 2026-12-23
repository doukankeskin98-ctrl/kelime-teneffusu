import {readFileSync} from 'node:fs';import vm from 'node:vm';import ts from 'typescript';
import type {ComponentType} from 'react';
import * as jsx from 'react/jsx-runtime';
/** The game's real icons for component tests: Node does not load .tsx files by itself. */
const loaded:Record<string,ComponentType<Record<string,unknown>>>={};
vm.runInNewContext(ts.transpileModule(readFileSync('components/ui/icons.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{exports:loaded,require:()=>jsx});
export const icons=loaded;
