'use client';
import {deferredGameScreen} from './DeferredScreen';

const arena=()=>import('./Arena');
const story=()=>import('./StoryExperience');
export const Arena=deferredGameScreen('Arena',async()=>({default:(await arena()).Arena}));
export const Rankings=deferredGameScreen('Rankings',async()=>({default:(await arena()).Rankings}));
export const StoryCollection=deferredGameScreen('StoryCollection',async()=>({default:(await story()).StoryCollection}));
export const StoryStrip=deferredGameScreen('StoryStrip',async()=>({default:(await story()).StoryStrip}));
export const StoryResult=deferredGameScreen('StoryResult',async()=>({default:(await story()).StoryResult}));
