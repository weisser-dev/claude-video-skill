import {selectComposition,renderStill,openBrowser} from "@remotion/renderer";import fs from "fs";
const [,, props,out,...shares]=process.argv;const inputProps=JSON.parse(fs.readFileSync(props));fs.mkdirSync(out,{recursive:true});
const b=await openBrowser("chrome");const serveUrl=process.cwd()+"/.tts/bundle";
const composition=await selectComposition({serveUrl,id:"Reel",inputProps,puppeteerInstance:b});
let k=0;const jobs=[];inputProps.scenes.forEach((s,i)=>shares.forEach((q)=>{const n=k++;jobs.push(()=>renderStill({composition,serveUrl,inputProps,puppeteerInstance:b,scale:0.25,frame:Math.min(composition.durationInFrames-1,Math.floor((s.start+(s.end-s.start)*q)*30)),output:`${out}/${String(n).padStart(3,"0")}.png`}))}));
await Promise.all([0,1,2].map(async()=>{while(jobs.length)await jobs.shift()()}));await b.close({silent:true});
