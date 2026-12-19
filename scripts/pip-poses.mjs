import {lightScene} from './pip-lighting.mjs';
// Shared vector drawings in the 2048px coordinate system of Noah's original.
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {writeFile, mkdir} from 'node:fs/promises';
const out = new URL('../artwork/Pip Reference/Matched/', import.meta.url);
await mkdir(out,{recursive:true});
const limb='#C48E55', shell='#F0D09E', shade='#E4B470', dark='#432D22',
 white='#FCFBFA', blush='#F3A094', leaf='#6FB95E', fold='#589D4C', curl='#734529';
const path=(d,c=limb)=>`<path fill="${c}" d="${d}"/>`;
const line=(d,w=24,c=dark)=>`<path fill="none" stroke="${c}" stroke-linecap="round" stroke-width="${w}" d="${d}"/>`;
const oval=(x,y,w,h,c)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
const group=(t,s)=>`<g transform="${t}">${s}</g>`;
const mirror=s=>group('translate(2020 0) scale(-1 1)',s);
const pair=s=>s+mirror(s);
const feet=pair(path('M735 1630L783 1763C724 1797 733 1866 807 1870Q870 1871 911 1864Q972 1855 968 1785Z'));
const seed='M1008 554C695 515 479 714 480 1002C480 1354 733 1805 1014 1805C1291 1805 1541 1368 1541 998C1541 705 1309 528 1008 554Z';
const body=path(seed,shade)+`<clipPath id="seed"><path d="${seed}"/></clipPath><g clip-path="url(#seed)">`+
 path('M380 400H963L1010 573Q1135 625 1280 645C1535 810 1470 1405 1172 1606Q951 1755 650 1561L360 1280Z',shell)+'</g>';
const sprout=path('M1007 572Q733 643 670 368Q668 359 681 353C832 288 1001 358 1007 572',fold)+
 path('M673 358Q828 417 993 570Q723 637 670 368Z',leaf)+
 path('M1011 574C1039 369 1230 231 1448 312Q1464 317 1460 332C1412 555 1263 640 1011 574',fold)+
 path('M1011 574C1039 369 1230 231 1448 312L1458 319Q1182 448 1011 574',leaf)+
 line('M1002 563C1008 353 1100 309 1100 234C1100 168 1003 164 1001 232C999 313 1185 314 1190 148',30,curl);
const down=path('M527 1120C418 1180 301 1395 361 1465C390 1507 449 1505 475 1464C506 1484 540 1450 525 1405Q553 1347 622 1302Z');
const up=path('M576 1122Q463 1093 451 1024C466 964 422 931 390 961C320 872 214 987 303 1120Q402 1276 562 1320Z');
const raised=group('translate(-36 -164)',up);
const sleep=path('M529 1259C548 1225 585 1228 618 1264Q708 1362 843 1388C872 1334 917 1340 927 1370C1014 1358 1049 1483 931 1505C770 1530 503 1374 529 1259Z');
const think=path('M499 1283C470 1410 579 1498 710 1430Q806 1381 863 1292C888 1297 926 1268 904 1233C964 1187 909 1117 853 1154Q800 1184 769 1251Q620 1375 562 1239Q520 1215 499 1283Z');
const eye=(x,k=1,pose='',gaze)=>group('translate('+x+' 1028) scale('+k+' 1)',oval(0,0,143,180,white)+
 (pose==='Sleepy'?line('M-86 0Q0 92 86 0',22):group('translate('+(gaze ?? [(pose==='Thoughtful'?-10:x<900?28:-28),(pose==='Thoughtful'?-40:2)]).join(' ')+')',oval(0,0,86,118,dark)+oval(-43,-66,39,42,white))));
function face(p){
 if(p==='Back')return '';
 if(p==='Side')return eye(1260,.78)+oval(1194,1258,75,41,blush)+line('M1380 1133Q1420 1198 1456 1134');
 if(p==='Three-quarter')return eye(635,.72)+eye(1017)+oval(577,1253,56,40,blush)+oval(1111,1261,81,43,blush)+line('M755 1132C771 1171 835 1186 857 1132');
 const mouth=p==='Happy'?group('translate(202 260) scale(.8 .8)',path('M899 1115Q1010 1134 1121 1115C1111 1327 907 1327 899 1115',dark)+path('M934 1226Q1010 1160 1086 1226Q1010 1318 934 1226',blush)):
 p==='Surprised'?oval(1010,1153,33,54,dark):line('M958 1131C980 1179 1050 1179 1073 1131');
 return eye(783,1,p)+eye(1227,.97,p)+pair(oval(701,1262,81,43,blush))+mouth;
}
const poses=['Waving','Three-quarter','Side','Back','Happy','Surprised','Thoughtful','Sleepy'];
const images=[];
for(const [i,p] of poses.entries()){
 const behind=[down+mirror(up),pair(down),'',pair(down),pair(raised),raised+mirror(group('translate(0 -75)',up)),mirror(down),''][i];
 const front=[ '', '',path('M827 1118C752 1178 626 1395 686 1465C715 1507 774 1505 800 1464C831 1484 865 1450 850 1405Q878 1347 947 1261C1025 1151 921 1040 827 1118Z'),'','','',think,pair(sleep)][i];
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048">${p==='Side'?group('translate(168 0) scale(.86 1)',feet+body+face(p)+front):feet+behind+body+face(p)+front}${p==='Back'?mirror(sprout):sprout}</svg>`;
 await writeFile(new URL(p+'.svg',out),svg);
 const png=await sharp(Buffer.from(svg)).png().toBuffer();
 await writeFile(new URL(p+'.png',out),png);
 images.push({input:await sharp(png).resize(260).png().toBuffer(),left:i%4*260,top:Math.floor(i/4)*260});
}
await sharp({create:{width:1040,height:520,channels:3,background:'#faf9f6'}}).composite(images).png().toFile(fileURLToPath(new URL('Preview.png',out)));

// Activity studies share the portrait geometry, including the leaf and curl.
const ink='#366B56', mint='#77BCA5', paper='#FFFAE7';
const book=path('M922 1670V1800L960 1766L994 1806V1670Z','#DE7056')
 +pair(path('M1010 1372Q810 1260 557 1288L589 1610L1010 1718Z',paper)
 +path('M1010 1395Q794 1304 526 1322L558 1662Q780 1643 1010 1738Z',ink))
 +path('M970 1379Q1010 1392 1050 1379V1722Q1010 1742 970 1722Z','#245444')
 +line('M772 1409L781 1564M723 1459L829 1469',28,'#FAD488');
const grip=path('M507 1243C346 1351 345 1567 540 1560C670 1555 667 1445 604 1439C632 1382 563 1364 535 1405Q516 1347 549 1298C591 1248 553 1205 507 1243Z');
const reading=feet+body+sprout+pair(oval(701,1240,81,43,blush))
 +pair(oval(783,1028,143,180,white)+oval(805,1078,86,118,dark))+oval(764,1016,38,40,white)+oval(1174,1016,38,40,white)
 +line('M958 1173Q1010 1238 1062 1173')+book+pair(grip);
const can=line('M579 1380C246 1219 285 1642 563 1574',69,ink)
 +path('M938 1514L1323 1353L1365 1441L947 1693Z',ink)
 +group('rotate(-23 1330 1390)',oval(1330,1390,59,100,mint))
 +path('M514 1310H1045V1644Q1045 1720 969 1720H590Q514 1720 514 1644Z',mint)
 +line('M518 1310H1041',48,ink)
 +path('M777 1628Q653 1640 648 1494Q773 1481 777 1628M783 1628Q774 1451 933 1438Q933 1615 783 1628',paper);
const garden=line('M1617 1831V1722',28,fold)
 +path('M1619 1791Q1465 1807 1443 1654Q1594 1638 1619 1791',fold)
 +path('M1614 1765Q1609 1594 1802 1586Q1786 1758 1614 1765',leaf)
 +path('M1420 1870Q1447 1824 1511 1826Q1619 1747 1720 1826Q1791 1829 1811 1870Z',curl)
 +line('M1442 1366L1482 1374M1542 1409L1570 1438M1601 1508L1611 1544M1446 1451L1473 1480M1498 1544L1505 1572',34,'#55A9CE');
const watering=group('translate(-78 0) scale(.9 1)',feet+body+sprout+eye(1260,.78,'',[25,38])+oval(1194,1258,75,41,blush)+line('M1380 1133Q1420 1198 1456 1134'))
 +path('M1185 1300C1305 1330 1270 1650 1010 1690L977 1554Q1110 1516 1128 1351Q1134 1293 1185 1300Z')
 +can+garden+path('M358 1150C223 1212 239 1426 366 1445C453 1458 478 1372 427 1346C454 1296 404 1269 367 1300Q362 1260 414 1231C484 1189 430 1113 358 1150Z')
 +path('M1080 1598Q1062 1591 1029 1584C976 1537 933 1584 953 1620C891 1647 941 1735 1024 1703Q1105 1677 1130 1630L1100 1590Z');
const studies=new URL('Activities/',out);
await mkdir(studies,{recursive:true});
const sheet=[];
for(const [i,[name,art]] of Object.entries({Reading:reading,Watering:watering}).entries()){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048">${art}</svg>`;
 await writeFile(new URL(name+'.svg',studies),svg);
 const png=await sharp(Buffer.from(svg)).png().toBuffer();
 await writeFile(new URL(name+'.png',studies),png);
 for(const size of [400,80])sheet.push({input:await sharp(png).resize(size).png().toBuffer(),left:400*i+(400-size)/2,top:size===400?0:400});
}
await sharp({create:{width:800,height:492,channels:3,background:'#faf9f6'}}).composite(sheet).png().toFile(fileURLToPath(new URL('Preview.png',studies)));

// Collection scenes reuse the same portrait parts at a uniform scale.
const lighting=!process.argv.includes('--flat');
const collection=new URL('../artwork/Pip Collection/'+(lighting?'Lighting':'Matched')+'/',import.meta.url);
await mkdir(collection,{recursive:true});
const at=(x,y,s,a)=>group(`translate(${x} ${y}) scale(${s})`,a);
const dot=(x,y,r,c)=>oval(x,y,r,r,c);
const box=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const gold='#FFBC29', lemon='#FFEB85', red='#ED5961', grass='#79BC51', pine='#286955';
const star=(x,y,s,c=lemon)=>at(x,y,s,path('M0 -40Q4 -4 30 0Q4 4 0 40Q-4 4 -30 0Q-4 -4 0 -40',c));
const glints=pts=>pts.map(([x,y,s])=>star(x,y,s)).join('');
const flower=(x,y,s,c=white)=>at(x,y,s,repeat(6,i=>group('rotate('+i*60+')',dot(0,-25,18,c)))+dot(0,0,16,c===gold?'#ED8D22':gold));
const tuft=(x,y,s)=>at(x,y,s,path('M0 0Q-12 -35 -48 -42Q-40 -8 0 0Q4 -42 40 -55Q40 -15 0 0',fold));
const lawn=box(78,660,868,60,30,grass)+tuft(145,674,.9)+tuft(861,685,.8)+flower(165,642,.46,red)+flower(831,661,.38);
const shadow=(x,w=136)=>oval(x,682,w,18,'#37223330');
const sun=(x,y)=>at(x,y,1,repeat(12,i=>group('rotate('+30*i+')',line('M0 -79V-99',10,gold)))+dot(0,0,59,gold)+dot(-18,-21,13,lemon));
const cloud=(x,y,s)=>at(x,y,s,box(-80,-22,160,35,17,white)+oval(0,-19,42,29,white));
const hills=path('M0 520Q260 324 565 523Q844 305 1024 451V768H0Z','#91CA72')+path('M0 558Q442 437 1024 551V768H0Z',grass);
const confetti=c=>repeat(12,i=>at((i%2?928:87)+Math.sin(i*7)*48,130+i*43,.9,group('rotate('+i*51+')',box(-7,-19,14,38,4,c||[red,gold,mint][i%3]))));
const joyful=pair(line('M693 1035Q783 900 873 1035',32))+pair(oval(701,1222,81,43,blush))+path('M917 1115Q1010 1138 1103 1115C1098 1314 922 1314 917 1115',dark)+oval(1010,1226,51,26,blush);
const pip=(x,s,f,arms='',hands='',hat=sprout)=>at(x-1010*s,685-1870*s,s,feet+arms+body+f+hat+hands);
const look=eye(783,1,'',[42,4])+eye(1227,.97,'',[42,4])+pair(oval(701,1262,81,43,blush))+line('M958 1131Q1010 1205 1073 1131');
const reach=path('M1265 1315C1348 1404 1510 1402 1590 1322C1589 1271 1641 1266 1667 1293C1756 1287 1764 1413 1667 1458C1510 1542 1300 1512 1230 1412Q1194 1335 1265 1315');
const heart=path('M0 147C-52 96 -201 14 -152 -90Q-99 -186 0 -96Q99 -186 152 -90C201 14 52 96 0 147',red)+line('M-109 -50Q-106 -78 -77 -80',16,'#FFADA6');
const bloom=line('M735 655V438',17,pine)+tuft(735,588,2.3)+oval(735,661,113,24,curl)+dot(735,382,123,'#fff69144')+dot(735,382,97,'#fff7a577')+flower(735,382,2,gold)+dot(735,382,25,lemon);
const oldTree=path('M235 672Q324 594 299 319L172 207L324 277L472 150L383 310Q346 614 454 672Z',curl)
 +repeat(8,i=>dot(117+i*80,236-97*Math.sin(i*.47),112,i%2?fold:grass))
 +repeat(7,i=>at(122+i*91,260-112*Math.sin(i*.52)+(i%2?26:-19),1,line('M0 0L8 -35',8,curl)+oval(20,-29,17,8,pine)+dot(0,0,32,red)+dot(-11,-11,7,'#FFD4B5')));
// Place the shoulders behind the shell for outward gestures.
const offering=path('M1410 1178C1512 1243 1587 1261 1672 1209C1666 1151 1718 1131 1749 1176C1817 1102 1901 1183 1824 1270C1709 1396 1516 1428 1370 1341Z');
const startled=path('M1430 1180Q1590 1132 1634 1016C1597 959 1646 916 1687 948C1742 853 1848 921 1812 1033Q1756 1244 1428 1352Z');
const hug=pair(path('M553 1243C457 1252 419 1412 517 1510C591 1584 713 1604 804 1561C880 1526 849 1424 776 1435C794 1386 739 1353 700 1397C646 1398 624 1359 620 1305Q611 1234 553 1243Z'));
const foliage=(x,y,k,angle,c)=>at(x,y,k,group('rotate('+angle+')',
 path('M-114 45C-155 8 -126 -52 -79 -52C-70 -105 11 -115 39 -70C84 -89 134 -42 111 1C151 57 61 105 27 74Q-14 114 -64 66Q-107 83 -114 45',c)
 +path('M-128 15Q-86 62 -42 28Q7 67 44 28Q98 47 114 -10C148 55 67 103 27 74Q-14 114 -64 66Q-107 83 -114 45Z','#164F4138')
 +path('M-76 -22Q-47 -35 -19 7Q-64 14 -76 -22M-13 2Q-4 -43 36 -42Q26 -2 -13 2','#DEF58477')));
const apple=line('M0 -22Q-5 -44 9 -52',6,curl)
 +path('M0 -27Q-13 -58 -46 -47Q-37 -20 0 -27',pine)
 +path('M0 -27C-52 -51 -48 48 0 34C38 48 57 -49 0 -27',red)+oval(-17,-9,6,10,'#FFCCAE');
const tree=!lighting?oldTree:
 foliage(321,193,1.56,0,pine)+foliage(536,153,.99,-15,pine)
 +path('M171 670C288 628 303 483 273 330Q258 255 125 223Q226 213 303 272L327 127L363 277Q443 190 566 183Q386 263 377 373Q340 595 442 669Q383 652 337 667L296 646Q259 673 171 670',curl)
 +path('M263 645Q346 545 303 313Q337 340 351 296Q313 511 351 622Q313 580 263 645','#AC6737')
 +line('M286 345Q319 462 279 550',9,'#D88B4555')
 +[[130,255,.85,-21],[206,158,1.02,-14],[335,112,1,4],[462,143,1,12],[626,187,.95,22],[683,245,.65,10],[377,213,.72,-8],[245,224,.64,17]]
 .map(([x,y,k,a],j)=>foliage(x,y,k,a,[fold,grass,'#8AC345',fold,grass,fold,grass,leaf][j])).join('')
 +[[110,270,.84],[216,151,.93],[271,255,.76],[357,116,1],[462,193,.85],[608,166,.89],[672,253,.79]].map(t=>at(...t,apple)).join('')
 +tuft(248,666,1.1)+tuft(198,672,.65);
const fire=oval(743,664,155,23,'#182A47')+line('M654 630L839 584M650 588L837 637',40,curl)
 +path('M740 613C575 604 687 460 682 424Q719 454 706 498Q785 419 751 345Q831 395 802 490L842 453Q908 604 740 613', '#FF8029')
 +path('M742 614Q639 585 749 486Q743 536 790 509Q832 610 742 614',lemon)
 +repeat(6,i=>oval(613+i*52,648+16*Math.sin(i*.62),32,23,i%2?'#867987':'#AC9B91'));
const forest=repeat(6,i=>at([26,137,238,775,902,1001][i],571,[1.2,.78,.55,.68,1.1,1.5][i],path('M0 -234L-82 -93H-54L-112 0H112L54 -93H82Z','#1F4159')));
const gift=box(612,488,236,195,15,mint)+box(704,488,49,195,0,red)
 +group('rotate(16 757 322)',pairRibbon()+box(626,292,267,58,10,fold)+box(735,292,49,58,2,red));
function pairRibbon(){return line('M759 292C595 278 697 133 759 292C924 278 820 133 759 292',23,red)}
const crown=path('M548 747L481 442L775 593L1010 376L1245 593L1539 442L1472 747Q1010 660 548 747',gold)
 +line('M563 746Q1010 665 1457 746',48,'#E48D22')+dot(481,442,55,lemon)+dot(1539,442,55,lemon)+dot(1010,376,55,lemon)
 +path('M1010 482L1097 575L1010 675L923 575Z','#398AC6');
const map=path('M516 1283L840 1353L1175 1261L1504 1331L1448 1665L1175 1600L840 1692L572 1622Z',paper)
 +path('M603 1422L837 1470L1175 1350L1418 1402L1391 1575L1175 1515L840 1615L635 1557Z','#9BCB78')
 +line('M690 1522Q869 1470 977 1536T1266 1436',23,white)+line('M1231 1411L1304 1487M1304 1411L1231 1487',30,red);
const folded=pair(path('M530 1340C480 1550 820 1630 968 1422Q1001 1377 999 1275C999 1198 921 1204 884 1281Q787 1454 640 1323Q550 1260 530 1340'));
const windowArt=box(634,75,315,345,130,'#C78B52')+box(653,94,277,307,115,'#ACE2FA')+sun(794,235)+line('M791 90V405M650 260H931',18,'#C78B52')+box(608,397,368,31,15,'#AD6B40');
const scenes=[
 ['Golden Flower','928de8','e6dfff',lawn+shadow(337)+pip(337,.338,look,lighting?down+offering:down,lighting?'':reach)+bloom+glints([[616,292,1],[856,343,.8],[796,220,1.3],[662,493,.6]])],
 ['Sunrise','fa8dab','ffeab0',cloud(140,240,.85)+cloud(810,182,1.2)+sun(757,397)+hills+shadow(411)+pip(411,.341,joyful,pair(raised))+tuft(802,688,1.7)+flower(767,632,.65)+flower(153,702,.48,red)],
 ['Campfire',...(lighting?['13163e','8262a1']:['16296a','b988b3']),repeat(30,i=>dot(30+i*33,50+(i*137)%263,i%3+1,white))+glints([[92,133,.65],[715,106,.8],[862,280,.48]])+forest+box(0,556,1024,220,0,'#275467')+oval(578,649,402,84,'#FFC16C24')+shadow(332)+pip(332,.33,look,lighting?down+offering+line('M1648 1346L2120 1000',29,curl)+path('M1680 1218C1668 1156 1733 1144 1762 1189L1801 1241C1832 1290 1770 1327 1735 1285Z'):down,(lighting?'':line('M1590 1390L2120 1000',26,curl))+group('rotate(-37 2120 1000)',box(2030,926,192,154,42,paper))+(lighting?'':reach))+fire],
 ['Surprise','c5a6f5','f7e3ff',confetti()+shadow(370)+shadow(733)+pip(370,.33,face('Surprised'),lighting?raised+startled:raised,lighting?'':reach)+gift+glints([[702,418,.83],[813,461,.5],[758,396,.44]])],
 ['Apple Tree','96dcff','edfaff',sun(879,142)+lawn+tree+shadow(501)+at(259,234,.239,reading)],
 ['Thinking','ffe184','fff5c9',shadow(464)+pip(464,.34,face('Thoughtful').replaceAll('translate(-10 -40)','translate(31 -40)'),mirror(down),think)+at(760,176,1,repeat(8,i=>group('rotate('+45*i+')',line('M0 -87V-106',11,gold)))+box(-29,38,58,47,14,ink)+dot(0,0,65,gold)+line('M-34 -8Q-30 -30 -11 -33',13,white))],
 ['Encouragement','ffbca9','fff1da',lawn+shadow(512)+pip(512,.34,joyful,'',lighting?at(1010,1504,1.98,heart)+hug:at(1010,1470,1.74,heart)+pair(group('translate(178 0)',grip)))+at(208,341,.31,heart)+at(806,256,.42,heart)+at(842,421,.2,heart)],
 ['Adventure','9adbff','fff5d0',sun(852,154)+cloud(627,210,.8)+hills+path('M786 509C667 546 678 574 743 620C798 659 708 712 547 768H928C990 649 785 586 771 560Q760 540 823 510Z',lemon)+shadow(360)+box(118,387,148,211,54,pine)+box(96,496,102,91,30,mint)+pip(360,.33,look,'',map+pair(grip))+tuft(153,695,1.2)],
 ['Golden Crown','4a175f','962067',confetti(gold)+glints([[200,155,.8],[815,221,1],[244,569,.65],[768,614,.6]])+shadow(512)+pip(512,.33,face('Happy'),pair(raised),'',sprout+crown)],
 ['Prayer','ffdfae','fff6e1',windowArt+oval(515,680,444,61,'#F6CA88')+shadow(344)+pip(344,.33,face('Sleepy'),'',folded)+line('M658 591L636 691M885 591L906 691',31,curl)+box(589,551,365,54,17,'#B77742')+path('M622 554L657 493Q722 473 771 506Q835 472 887 493L920 554Q824 539 771 568Q711 540 622 554',ink)
 +path('M635 543L663 484Q722 462 771 495Q835 462 881 484L907 543Q824 528 771 557Q711 529 635 543',paper)
 +line('M771 496V552',6,'#D3AC76')+line('M691 496L739 503M685 514L738 521M802 503L854 495M802 521L861 514',5,'#DCB883')
 +path('M779 545L799 540L805 594L793 584L782 596Z',red)]
];
const tiles=[];
for(const [i,[label,top,bottom,scene]] of scenes.entries()){
 const name=String(i+1).padStart(2,'0')+' '+label;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768" width="2048" height="1536"><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#${top}"/><stop offset="1" stop-color="#${bottom}"/></linearGradient>${box(0,0,1024,768,0,'url(#sky)')}${lighting?lightScene(i,scene):scene}</svg>`;
 await writeFile(new URL(name+'.svg',collection),svg);
 const png=await sharp(Buffer.from(svg)).png().toBuffer();
 await writeFile(new URL(name+'.png',collection),png);
 tiles.push({input:await sharp(png).resize(320).png().toBuffer(),left:i%5*324,top:Math.floor(i/5)*244});
}
await sharp({create:{width:1616,height:484,channels:3,background:white}}).composite(tiles).png().toFile(fileURLToPath(new URL('Preview.png',collection)));

// Pair each source concept (left) with its new illustration (right).
const comparison=[];
for(const [i,[label]] of scenes.entries()){
 const name=String(i+1).padStart(2,'0')+' '+label+'.png';
 for(const side of [0,1]){
  const src=sharp(fileURLToPath(new URL((side?'':lighting?'../Matched/':'../')+name,collection)));
  const {width,height}=await src.metadata();
  if(side && (width!==2048 || height!==1536)) throw Error(name);
  comparison.push({input:await src.resize(400,300,{fit:'contain',background:white}).png().toBuffer(),left:Math.floor(i/5)*834+side*404,top:i%5*312});
 }
}
await sharp({create:{width:1638,height:1548,channels:3,background:white}}).composite(comparison).png().toFile(fileURLToPath(new URL('Before and After.png',collection)));

// Standalone page illustrations. Keep local shadows, omit sky and full-frame light.
if(lighting){
 const dest=new URL('../Standalone/',collection);
 await mkdir(dest,{recursive:true});
 const cards=group('rotate(-12 1010 1490)',box(635,1280,750,430,50,fold))
  +group('rotate(8 1010 1490)',box(630,1280,760,430,50,'#9979CA'))
  +box(637,1300,746,424,49,ink)+box(652,1314,716,390,39,paper)
  +line('M786 1430H821M850 1430H1227M786 1512H1183M786 1594H1086',29,ink)
  +path('M1201 1314H1300V1510L1250 1471L1201 1510',red);
 const done=box(660,1285,700,462,68,ink)+box(687,1312,646,407,45,paper)
  +box(878,1256,264,86,34,mint)
  +repeat(3,j=>at(889,1382+j*111,1,line('M0 29L32 61L92 0',29,fold)+line('M147 31H254',31,'#C6AD85')));
 const peeking=at(67,0,.44,'<clipPath id="ledge"><rect width="2020" height="1334"/></clipPath>'+
  '<g clip-path="url(#ledge)">'+body+sprout+face('')+'</g>'+
  pair(path('M607 1322C626 1210 792 1214 813 1322C834 1436 754 1455 722 1411C654 1463 585 1415 607 1322')));
 const lantern=line('M637 463L688 326Q718 260 790 272',13,curl)
  +dot(790,368,150,'url(#flash)')+line('M790 272V307',14,curl)
  +path('M736 312H844L856 443H724Z',gold)+box(743,319,94,108,18,lemon)
  +path('M756 414Q736 392 780 350Q783 373 801 332Q851 412 803 415',white)
  +path('M715 316L772 274H809L865 316Z',curl)+box(719,432,142,19,9,curl);
 const fingers=path('M1680 1218C1668 1156 1733 1144 1762 1189L1801 1241C1832 1290 1770 1327 1735 1285Z');
 const flag=line('M663 610L687 168',17,curl)+path('M694 180C766 122 842 247 946 174L930 334C821 395 772 289 684 337Z',red)
  +star(805,261,1.17,paper)+dot(687,161,19,gold);
 const planter=path('M700 1450H1320L1263 1740H757Z','#B75A3E')+box(670,1395,680,102,34,'#ED9460')
  +line('M1010 1409V1337',26,pine)+at(1010,1394,2.8,tuft(0,0,1));
 const restingArms=path('M669 442C733 457 731 539 654 552L474 559C410 560 409 489 454 488C452 469 473 465 491 474L603 466Q626 426 669 442')
  +path('M361 449C315 477 332 553 398 566Q487 584 574 570C619 559 617 504 574 501C575 480 548 479 530 493Q437 503 410 465Q392 435 361 449');
 const resting=shadow(512)+group('rotate(-18 510 411)',at(198,72,.31,body+sprout+face('Sleepy')))
  +box(261,552,516,123,36,ink)+box(296,571,481,79,20,paper)
  +line('M340 610H770',5,'#DEC295')+path('M625 603H679V693L652 670L625 693',red)
  +oval(512,560,161,24,'url(#shadeSoft)')+restingArms;
 const scope=group('rotate(-19 439 411)',box(436,382,174,58,9,ink)+box(541,364,184,94,14,pine)+box(665,342,173,138,18,ink)
  +box(430,369,36,84,12,gold)+box(639,352,38,116,9,gold)+oval(837,411,41,82,gold)+oval(841,411,28,65,'#72D7E7')+oval(846,385,9,20,white));
 const choices=[
  ['Peeking',7,peeking],
  ['Lantern',1,shadow(385)+pip(385,.34,look,down+offering)+lantern+at(42,49,.34,fingers)],
  ['Seedling',4,shadow(512)+pip(512,.34,face(''),'',planter+hug)],
  ['Resting',7,resting],
  ['Milestone',1,shadow(418)+pip(418,.34,face('Happy'),down+offering)+flag+at(75,49,.34,fingers)],
  ['Telescope',7,shadow(366)+pip(366,.34,look,down+group('translate(0 -248)',offering))+scope+at(23,-35,.34,fingers)+star(940,206,.82,gold)],
  ['Waving',4,shadow(512)+pip(512,.34,face(''),down+mirror(up))],
  ['Apple Tree',4,scenes[4][3].slice(sun(879,142).length)],
  ['Verse Review',7,shadow(512)+pip(512,.34,face(''),'',cards+hug)],
  ['Day Complete',1,shadow(512)+pip(512,.34,joyful,'',done+hug)+star(274,321,.84,gold)+star(762,233,1.12,gold)+star(740,308,.5,gold)],
  ['Encouragement',6,scenes[6][3].slice(lawn.length)],
  ['Golden Flower',0,shadow(735)+scenes[0][3].slice(lawn.length)],
  ['This Way',7,shadow(429)+pip(429,.34,look,down+offering)+line('M760 431H882M839 388L882 431L839 474',25,fold)]
 ];
 const grid=[];
 for(const [j,[label,i,art]] of choices.entries()){
  const content=lightScene(i,art,true);
  const svg=(view,w,h)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${w}" height="${h}">${content}</svg>`;
  const {info}=await sharp(Buffer.from(svg('0 0 1024 768',2048,1536))).trim({threshold:1}).png().toBuffer({resolveWithObject:true});
  const w=info.width+64,h=info.height+64;
  const source=svg([(-info.trimOffsetLeft-32)/2,(-info.trimOffsetTop-32)/2,w/2,h/2].join(' '),w,h);
  await writeFile(new URL(label+'.svg',dest),source);
  const png=await sharp(Buffer.from(source)).png().toBuffer();
  await writeFile(new URL(label+'.png',dest),png);
  await sharp(png).resize({height:640}).webp({quality:93}).toFile(fileURLToPath(new URL(label+'.webp',dest)));
  const thumb=await sharp(png).resize(296,246,{fit:'inside'}).png().toBuffer({resolveWithObject:true});
  grid.push({input:thumb.data,left:(j<5?j*320:160+(j-5)%4*320)+Math.floor((320-thumb.info.width)/2),top:(j<5?0:j<9?270:540)+Math.floor((270-thumb.info.height)/2)});
 }
 const bg=Buffer.from('<svg width="1600" height="810"><rect width="1600" height="810" fill="#fff9ed"/><rect y="270" width="1600" height="270" fill="#232044"/></svg>');
 await sharp(bg).composite(grid).png().toFile(fileURLToPath(new URL('Preview.png',dest)));
}

// Full-bleed icon studies. Leave corner masking to the device.
if(lighting){
 const icons=new URL('../App Icons/',collection);
 await mkdir(icons,{recursive:true});
 const samples=[];
 const palettes=[['Lagoon','#4FD5CA','#007F91'],['Iris','#A999FA','#6042BC'],['Sky','#7BD8FF','#2782E2']];
 for(const [i,[name,top,bottom]] of palettes.entries()){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="350 42 1320 1320" width="1024" height="1024"><linearGradient id="bg" x2=".2" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>${box(350,42,1320,1320,0,'url(#bg)')}${lightScene(7,body+sprout+face(''),true)}</svg>`;
  await writeFile(new URL(name+'.svg',icons),svg);
  const png=await sharp(Buffer.from(svg)).png().toBuffer();
  await writeFile(new URL(name+'.png',icons),png);
  for(const [size,left,top] of [[236,18,16],[64,68,268],[40,148,280]]){
   const mask=Buffer.from(`<svg width="${size}" height="${size}">${box(0,0,size,size,size*.223,white)}</svg>`);
   samples.push({input:await sharp(png).resize(size).composite([{input:mask,blend:'dest-in'}]).png().toBuffer(),left:left+272*i,top});
  }
 }
 await sharp({create:{width:816,height:348,channels:3,background:'#FAF8F3'}}).composite(samples).png().toFile(fileURLToPath(new URL('Preview.png',icons)));
}

// Emotional reactions share the portrait silhouette and lighting.
if(lighting){
 const reactions=new URL('../Expressions/',collection);
 await mkdir(reactions,{recursive:true});
 const softEyes=eye(783,1,'',[20,39])+eye(1227,.97,'',[-20,39]);
 const cheeks=pair(oval(701,1262,81,43,blush));
 const frown=line('M950 1219Q1010 1150 1070 1219',26);
 const droop=group('translate(0 235) scale(1 .59)',sprout);
 const tear=path('M1327 1175C1313 1210 1249 1270 1296 1306C1338 1338 1388 1303 1370 1257Z','#55BEEA')+oval(1308,1269,11,17,white);
 const question=line('M673 195C669 134 764 129 763 181C763 222 721 215 721 248',23,'#8766CD')+dot(721,286,13,'#8766CD');
 const poses=[
  ['Puzzled',shadow(482)+pip(482,.34,eye(783,1,'',[34,-11])+eye(1227,.97,'',[31,-11])+cheeks+line('M965 1181Q1016 1143 1075 1177'),mirror(down),think)+question],
  ['Disappointed',shadow(512)+pip(512,.34,softEyes+cheeks+frown,pair(down),'',droop)],
  ['Teary',shadow(512)+pip(512,.34,eye(783,1,'Sleepy')+eye(1227,.97,'Sleepy')+cheeks+frown+tear,'',pair(sleep),droop)]
 ];
 const samples=[];
 for(const [i,[name,art]] of poses.entries()){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="128 0 768 768" width="1536" height="1536">${lightScene(7,art,true)}</svg>`;
  await writeFile(new URL(name+'.svg',reactions),svg);
  const png=await sharp(Buffer.from(svg)).png().toBuffer();
  await writeFile(new URL(name+'.png',reactions),png);
  const webp=await sharp(png).resize(640).webp({quality:94}).toBuffer();
  await writeFile(new URL(name+'.webp',reactions),webp);
  if(i===0)await writeFile(new URL('../public/pip/companion/puzzled.webp',import.meta.url),webp);
  for(const size of [300,80])samples.push({input:await sharp(png).resize(size).png().toBuffer(),left:i*300+(300-size)/2,top:size===300?0:300});
 }
 await sharp({create:{width:900,height:380,channels:3,background:'#fffaf1'}}).composite(samples).png().toFile(fileURLToPath(new URL('Preview.png',reactions)));
}

// Square avatar files also need to read inside a circular profile mask.
if(lighting){
 const folder=new URL('../Avatars/',collection);
 await mkdir(folder,{recursive:true});
 const dots=pair(oval(701,1262,81,43,blush));
 const smile=line('M958 1131Q1010 1205 1073 1131');
 const wink=eye(783)+line('M1139 1055Q1227 941 1315 1055',34)+dots+smile;
 const shades=pair(path('M588 916Q780 866 946 934C993 1267 551 1242 588 916','#343156')
  +line('M663 1055L744 959M755 1067L838 969',27,'#7978AB'))
  +line('M922 986Q1010 923 1098 986',43,'#343156')+dots+smile;
 const specs=pair(line('M610 1004C610 802 951 802 951 1004C951 1265 610 1265 610 1004',32,ink))+line('M953 1008Q1010 966 1067 1008',30,ink);
 const half=pair(line('M693 1022Q783 1115 873 1022',33))+dots+smile;
 const skyStars=star(531,644,2.1)+star(1460,425,1.5)+star(665,393,1.25);
 const love=pair(at(783,1020,.94,heart))+dots+smile;
 const garland=repeat(5,i=>flower(675+i*167,710-86*Math.sin(i*Math.PI/4),1.96,[white,gold,red,gold,white][i]));
 const portraits=[
  ['sky','7BD8FF','2782E2',face('')],
  ['joy','FFCF7B','FB7259',joyful,skyStars],
  ['reader','8CE4CD','198A91',face('')+specs,group('translate(0 -55)',book+pair(grip))],
  ['royal','C2A4FF','6544B3',face('Happy'),crown],
  ['wink','FFAEBB','E04F83',wink,star(1452,809,2.3)],
  ['dreamer','8379CE','242455',half,skyStars+path('M690 295A130 130 0 1 0 700 454A106 106 0 0 1 690 295',lemon)],
  ['sunny','FFE994','FF9A2E',shades],
  ['bloom','91DDB3','329D72',face(''),garland],
  ['curious','91DEFC','5574D7',face('Thoughtful'),think],
  ['love','FFD0CE','EA7092',love],
  ['surprise','76E4E0','238EB1',face('Surprised'),skyStars],
  ['music','E5A6FE','905CCD',half,line('M478 1036C429 346 1591 346 1542 1036',65,'#423260')+pair(box(409,891,189,334,90,'#574282')+box(436,926,105,236,49,mint))]
 ];
 const tiles=[];
 for(const [i,[id,a,b,expression,extra='']] of portraits.entries()){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="250 40 1520 1520" width="1024" height="1024"><linearGradient id="back" x2=".2" y2="1"><stop stop-color="#${a}"/><stop offset="1" stop-color="#${b}"/></linearGradient>${box(250,40,1520,1520,0,'url(#back)')}${lightScene(7,body+sprout+expression+extra,true)}</svg>`;
  await writeFile(new URL(id+'.svg',folder),svg);
  const png=await sharp(Buffer.from(svg)).png().toBuffer();
  await writeFile(new URL(id+'.png',folder),png);
  const webp=await sharp(png).resize(256).webp({quality:94}).toBuffer();
  await writeFile(new URL('../public/avatars/pip-'+id+'.webp',import.meta.url),webp);
  for(const size of [186,40]){
   const mask=Buffer.from(`<svg width="${size}" height="${size}">${dot(size/2,size/2,size/2,white)}</svg>`);
   const input=await sharp(webp).resize(size).composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
   tiles.push({input,left:i%4*210+(210-size)/2,top:Math.floor(i/4)*252+(size===186?10:202)});
  }
 }
 await sharp({create:{width:840,height:756,channels:3,background:'#FFFAF1'}}).composite(tiles).png().toFile(fileURLToPath(new URL('Preview.png',folder)));
}

// Word win, with transparent edges so the card is the backdrop.
if(lighting){
 const ribbons=repeat(10,i=>at(i%2?868+(i%3)*38:81+(i%3)*38,125+Math.floor(i/2)*110,1,
  group('rotate('+i*43+')',box(-12,-30,24,60,7,[red,mint,gold,'#9472E8'][i%4]))));
 const art=shadow(512)+pip(512,.353,joyful,pair(raised))+ribbons+
  star(262,205,1.3,gold)+star(770,135,1.45,gold)+star(790,528,1.05,gold)+star(250,570,.97,gold);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 48 1024 680" width="1536" height="1020">${lightScene(1,art,true)}</svg>`;
 await writeFile(new URL('../Standalone/Celebration.svg',collection),svg);
 const png=await sharp(Buffer.from(svg)).png().toBuffer();
 await writeFile(new URL('../Standalone/Celebration.png',collection),png);
 await sharp(png).resize(768).webp({quality:94}).toFile(fileURLToPath(new URL('../public/pip/companion/celebration.webp',import.meta.url)));
}
