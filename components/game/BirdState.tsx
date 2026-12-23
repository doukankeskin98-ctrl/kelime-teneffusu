'use client';
import type {ReactNode} from 'react';
import {Bird,type BirdPose} from './GameArt';

/** An empty or broken moment, told by the swallow: what happened in one line and the single thing worth doing. */
export function BirdState({pose,title,children,action,small=false}:{pose:BirdPose;title:string;children:ReactNode;action?:ReactNode;small?:boolean}){
 return <section className={'bird-state'+(small?' is-small':'')}><Bird pose={pose}/><h3>{title}</h3><p>{children}</p>{action}</section>;
}
