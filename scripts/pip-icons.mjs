import sharp from 'sharp';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const dest=new URL('../artwork/Pip Collection/Interface/',import.meta.url);
const web=new URL('../public/pip/icons/',import.meta.url);
for(const d of [dest,web])await mkdir(d,{recursive:true});
const palette={
 green:['A5DE50','49AF48','23864C'], teal:['78E8D7','29B6A1','147275'],
 gold:['FFF483','FFCA33','F49515'], red:['FF9378','F54B50','C92947'],
 orange:['FFCE3E','FF7823','EA422C'], purple:['C9A2FF','9566E5','6344BA'],
 blue:['89E5FF','41ACED','2971C6'], brown:['EBB26E','AD6C42','774028']
};
const defs=Object.entries(palette).map(([id,cs])=>`<linearGradient id="${id}" x2=".3" y2="1">${cs.map((c,i)=>`<stop offset="${i/2}" stop-color="#${c}"/>`).join('')}</linearGradient>`).join('');
const color=c=>palette[c]?'url(#'+c+')':c;
const path=(d,c)=>`<path d="${d}" fill="${color(c)}"/>`;
const line=(d,c,w)=>`<path d="${d}" fill="none" stroke="${color(c)}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color(c)}"/>`;
const rect=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color(c)}"/>`;
const group=(t,s)=>`<g transform="${t}">${s}</g>`;
const gloss='#ffffffad',cream='#FFF9DF';
const sprout=path('M48 63C10 65 2 35 6 24Q45 17 48 63','teal')+
 path('M49 56Q46 9 94 9Q94 57 49 56','green')+
 line('M49 79Q46 51 69 34M49 68L28 46','#248855',8);
const person=(x,y,c)=>group('translate('+x+' '+y+')',path('M-26 33C-28 6 27 4 26 33Q24 43 0 43Q-24 43 -26 33',c)+dot(0,-7,17,c)+dot(-6,-14,4,gloss));
const icons={
 learn:sprout+path('M11 84Q14 70 33 72Q52 57 70 73Q84 70 90 85Q91 92 75 92H24Q8 92 11 84','brown'),
 live:person(30,44,'purple')+person(70,39,'blue')+group('translate(50 60) scale(.79)',person(0,0,'gold')),
 daily:Array.from({length:8},(_,i)=>group('rotate('+i*45+' 50 50)',line('M50 8V15','#FFA51F',10))).join('')+dot(50,50,28,'gold')+line('M34 45Q36 37 44 34',gloss,7),
 word:group('rotate(-7 50 50)',rect(11,9,78,84,17,'#187461')+rect(11,7,78,78,17,'teal')+line('M30 66L47 27Q50 22 53 27L70 66M38 52H62',cream,11)),
 trivia:rect(36,66,28,29,11,'blue')+path('M34 73C35 55 16 53 16 35A34 31 0 1 1 84 35C84 54 66 56 66 73Z','gold')+line('M47 69L39 42L50 49L61 42L53 69',cream,6)+line('M29 32Q31 23 40 20',gloss,7)+rect(31,68,38,11,5,'purple'),
 furnace:line('M8 45H31M14 65H26','#F8A22E',9)+path('M30 78Q72 68 88 16Q103 67 68 88Q46 102 30 78','orange')+group('translate(37 -3) scale(.62)',sprout)+path('M50 85Q73 74 81 54Q83 86 50 85','gold'),
 quizzes:rect(13,12,74,82,14,'blue')+rect(22,22,56,61,7,cream)+rect(32,6,36,21,8,'gold')+[40,62].map(y=>group('translate(30 '+y+')',line('M0 4L5 9L14 0','#269457',6)+line('M24 5H39','#6896B4',6))).join(''),
 profile:group('translate(50 39) scale(1.26)',person(0,0,'red')),
 fruit:line('M48 39Q44 21 56 11','#784632',8)+path('M53 27Q60 2 87 9Q80 33 53 27','green')+path('M49 33C15 17 -4 52 20 82Q31 98 50 91Q70 99 84 78C103 44 78 18 49 33','red')+line('M24 54Q24 45 34 43',gloss,8),
 flame:path('M45 4C65 11 75 33 70 48Q83 42 82 30C108 72 79 96 50 96C15 96 0 67 21 36Q21 51 30 52Q54 32 45 4','orange')+path('M50 92C26 89 28 70 44 57Q43 67 49 69Q58 60 55 45C81 72 66 92 50 92','gold')
};
const tiles=[];
for(const [i,[name,art]] of Object.entries(icons).entries()){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><defs>${defs}</defs>${art}</svg>`;
 for(const d of [dest,web])await writeFile(new URL(name+'.svg',d),svg);
 const png=await sharp(Buffer.from(svg),{density:288}).png().toBuffer();
 await writeFile(new URL(name+'.png',dest),png);
 for(const size of [92,26])tiles.push({input:await sharp(png).resize(size).png().toBuffer(),left:i%5*144+(144-size)/2,top:Math.floor(i/5)*164+(size===92?12:117)});
}
await sharp({create:{width:720,height:328,channels:3,background:'#fffaf1'}}).composite(tiles).png().toFile(fileURLToPath(new URL('Preview.png',dest)));
