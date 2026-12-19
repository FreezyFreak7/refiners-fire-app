// Key light position and size in the collection's 1024 × 768 viewBox.
const lights=[
 [735,382,285],[757,397,440],[750,511,408],[723,430,228],[879,142,390],
 [760,176,254],[512,499,270],[852,154,365],[512,255,352],[794,235,425]
];
const paint=id=>'url(#'+id+')';
function gradient(id,colors,radial=false){
 const tag=radial?'radialGradient':'linearGradient';
 const stops=colors.map(([offset,color,opacity=1])=>
  `<stop offset="${offset}" stop-color="#${color}" stop-opacity="${opacity}"/>`).join('');
 return `<${tag} id="${id}" ${radial?'':'x1="0" y1="0.8" x2="1" y2="0.2"'}>${stops}</${tag}>`;
}
const ellipse=(x,y,w,h,id)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${paint(id)}"/>`;
export function lightScene(i,art,transparent=false){
 const [x,y,r]=lights[i], night=i===2, bright=[0,1,2,3,5,9].includes(i);
 const defs=[
  gradient('limb',[[0,night?'985239':'A66B41'],[.5,'C48E55'],[1,bright?'E9B878':'DBA96E']])
   .replace('y1="0.8" x2="1" y2="0.2"', 'y1="1" x2="0.32" y2="0"'),
  gradient('ground',[[0,'30192A',.32],[.48,'30192A',.19],[1,'30192A',0]],true),
  gradient('skin',[[0,night?'AC6950':'DA995F'],[.38,'EDBE86'],[.78,'F6D8A5'],[1,bright?'FFF0AE':'FFE5B2']]),
  gradient('edge',[[0,'A46046'],[.46,'D28B54'],[.82,bright?'FFCA62':'E7B578'],[1,'FFF5BF']]),
  gradient('leafLight',[[0,'398649'],[.68,'70BA55'],[1,bright?'D5DF56':'91D06A']]),
  gradient('leafDark',[[0,'286141'],[.64,'539743'],[1,'8BC649']]),
  gradient('metal',[[0,'E88119'],[.44,'FFB619'],[.71,'FFE16A'],[1,'FFBB23']]),
  gradient('rose',[[0,'CF3656'],[.65,'FA6472'],[1,'FF9983']]),
  gradient('flash',[[0,'FFFACB',.89],[.23,'FFDB58',.56],[.6,'FFAB30',.24],[1,'FFA331',0]],true),
  gradient('pool',[[0,'FFCC60',.91],[.48,'F79635',.49],[1,'ED6C29',0]],true),
  gradient('shadeSoft',[[0,'2A1021',.52],[1,'240D25',0]],true),
  gradient('corners',[[0,'241344',0],[.65,'241344',0],[1,'241344',night ? .48 : .095]],true),
  gradient('rim',[[0,'FFFEDD',0],[.73,'FFFEDD',0],[1,'FFFBB2',bright?.96:.44]]),
  gradient('meadow',[[0,'43883C'],[.68,'86C449'],[1,'BED355']])
 ].join('');
 const colors={C48E55:"limb",F0D09E:'skin',E4B470:'edge','6FB95E':'leafLight','589D4C':'leafDark',FFBC29:'metal',ED5961:'rose','79BC51':'meadow'};
 art=art.replace(/fill="#([A-F0-9]{6})"/g,(all,c)=>colors[c]?'fill="'+paint(colors[c])+'"':all)
  .replace(/(<g clip-path="url\(#seed\)">.*?)<\/g>/,'$1<path d="M1020 553C1610 560 1650 1215 1260 1655C1570 1145 1510 646 1020 553" fill="url(#rim)"/>'+ellipse(976,563,337,96,'shadeSoft')+'</g>');
 // Soften the base beneath Pip and the present, with a tighter contact shadow.
 let base=0;
 art=art.replace(/<ellipse cx="([0-9]+)"[^>]*fill="#37223330"\/>/g,(_,center)=>{
  const cx=Number(center);
  base ||= cx;
  const offset=Math.max(-72,Math.min(72,(cx-x)*.2));
  return ellipse(cx+offset,686,197,32,'ground')+ellipse(cx,684,135,19,'shadeSoft');
 });
 // Ground props behind their silhouettes.
 const props={
  0:[[725,666,159,25]], 2:[[721,660,224,45]], 4:[[315,672,208,27]],
  9:[[760,690,222,33],[636,693,49,12],[906,693,49,12]]
 };
 if(props[i])art=art.replace('<ellipse cx="'+base+'" cy="684"',
   props[i].map(args=>ellipse(...args,'ground')).join('')+'$&');
 if(transparent)return "<defs>"+defs+"</defs>"+art;
 let back=ellipse(x,y,r,r,'flash'),front='';
 if(night){
  art=art.replace('#1F4159','#141933').replaceAll('#1F4159','#181D3D').replace('#275467','#25233D')
    .replace(/<ellipse cx="578".*?\/>/,ellipse(730,630,507,164,'pool')+ellipse(750,510,370,354,'flash'));
  back='<path fill="#34335B" d="M0 393Q196 288 418 458T1024 354V585H0Z"/><path fill="#222644" d="M0 424Q322 535 630 428T1024 422V572H0Z"/>';
  front=ellipse(754,529,165,152,'flash')+Array.from({length:15},(_,j)=>`<ellipse cx="${768+Math.sin(j*4)*68}" cy="${408-j*13}" rx="${2+j%3}" ry="${4+j%4}" fill="#FFDB7D" opacity="${1-j*.047}"/>`).join('');
 }
 if(night)front+='<path fill="#11132D" d="M0 768V649Q45 614 93 675Q177 641 209 713Q288 697 336 768ZM1024 768V636Q986 633 957 679Q920 670 889 715Q815 705 783 768Z"/>';
 if(i===0)art=art.replace(/<ellipse cx="735" cy="382" rx="123".*?\/>/,ellipse(735,382,156,156,'flash')).replace('#fff7a577','#fff7a522');
 if(i===9)back+='<path fill="#FFF9CB" opacity=".22" d="M648 418H923L635 768H65Z"/>';
 if([0,1,3,5,8].includes(i))front+=`<g opacity=".38">${ellipse(x,y,r*.35,r*.35,'flash')}</g>`;
 return '<defs>'+defs+'</defs>'+back+art+front+'<rect width="1024" height="768" fill="url(#corners)"/>';
}
