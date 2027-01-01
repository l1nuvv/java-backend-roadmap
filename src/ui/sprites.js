// Hand-drawn sprite rows. Group runs by ink to keep each SVG small.
const ink={k:"#111821",d:"#374158",s:"#69748c",w:"#fff3ce",y:"#ffc362",r:"#d76b42",a:"#84f4d5",b:"#329e94",p:"#dd98ff",v:"#8056b5",f:"#f1ac83",h:"#894850"};
const sprites={
  hero:[
    "......kkkkkkkk.....",
    "....kkrrrrrryyk....",
    "...krrryyyrrrrkk...",
    "..khrrrrrrrrrrryk..",
    "..khrrhhrrrhrrrkk..",
    "..khhhffhhffhffk...",
    ".kddkhfffffffffk...",
    ".kaskkkkkkffkkkkk..",
    ".kaskdaaadkkdaaadk.",
    ".kddkddddkffkdddk..",
    "..kkhhfffffffffk...",
    "...kkkhffwwwwfk....",
    "....kbbhhhhhhkk....",
    "...kbaaabbbbaabk...",
    "..kbbbaaaaaabbbbk..",
    ".kbbdbbawbbawbbdbk.",
    ".kbbdbbawbbawbbdbk.",
    ".kaadbbbbbbbbbbdak.",
    ".kffkddddddddddkfk.",
    "..kkkdddk..kdddkk..",
    "...ksssdk..kdsssk..",
    "...kkkkkk..kkkkkk.."],
  B01:[
    ".......aa.......","......ab........","..kkkkkkkkkkkk..",".kyyyyyyyyyyyyk.",".kykkkkkkkkkkyk.","rkykakkakkkkkykr","rkykkakakkkkkykr","rkykkkkkkkkkkykr","rkykakkkkkkakykr",".kykkaaaaaakkyk.",".kykkkkkkkkkkyk.",".krrrrrrrrraark.","..kkkddddddkkk..",".ksskkkddkkkssk.","krrrk......krrrk","kkkkk......kkkkk"],
  B02:[
    "......kkk.......","...kkkaaaakk....","..kaabbbbaaak...","..kabbwwabbak...",".kabbwaawabbbk..","kabbwwwwwwabbak.","kbbbbbbbbbbbbbk.","kkkwwakkawwwkkk.","akdkkkkkkkkkdka.","akdddddddddddka.","kbbkkwwwwwkkbbk.","kaabbkkkkkbbaak.","kakkbbaaaabbkak.","kk..kbbabbk..kk.","....kaakaak.....","....kkk.kkk....."],
  B03:[
    "k..............k","kk....kkkk....kk","kpk.kkvvvvkk.kpk","kvkkvppppppvkkvk",".kvvppwwwwppvvk.","..kvppvvvvppvk..",".kkvvkkkkkkvvkk.","kppvkkryyrkkvppk","kvvvkrywwyrkvvvk","kppvkkryyrkkvppk",".kkvvkkkkkkvvkk.","..kvppvvvvppvk..",".kvvppwwwwppvvk.","kvkkvppppppvkkvk","kpk.kkvvvvkk.kpk","kk....kkkk....kk"],
  B04:[
    ".......yy.......","..y...yyyy...y..","..yy.yrwwry.yy..","..yyyyyyyyyyyy..","k.krrrrrrrrrrk.k","kkkkkkkkkkkkkkkk","krkkrrddddrrkkrk","kykrwwrddrwwrkyk","krkkryrddryrkkrk",".kddkkkkkkkkddk.","..kddwwkkwwddk..",".kykkwkkkkwkkyk.","kyrdkrrrrrrkdryk","krkdkkddddkkdkrk","kkkydkywwykdykkk","..kkkkyyyykkkk.."],
  terminal:["ssssssssssss","swwwwwwwwwws","skkkkkkkkkks","skkakkkkkkks","skkkakkkkkks","skkakkaaakks","skkkkkkkkkks","ssssssssssss","....sdds....","..ssssssss.."],
  java:[".....y..y...","....y..y....",".....r..r...","..wwwwwwww..","..wywwwwwryy","..wywwwwwr.y","..rywwwwwryy","...ryyyyr...","....rrrr....","yyyyyyyyyyyy",".rrrrrrrrrr."],
  data:["..bbbbbbb..",".baawaaaab.","baaaaaaaaab","bbbbbbbbbbb","baaaaaaaabb","bbwwbbbbbbb","baaaaaaaabb","bbwwbbbbbbb","baaaaaaaabb",".bbbbbbbbb."],
  web:["...aaaa...","..abbbba..",".abaaaaab.","abbbabbbba","aabaabaaab","abbbabbbba",".abaaaaab.","..abbbba..","...aaaa..."],
  shield:["....ww....","..wwaaww..","wwaaaaaaww","waabbbbaaw","waabwwbaaw","waabwwbaaw",".wabbbba w.".replace(" ",""),".wwaaaaww.","..wwaaww..","....ww...."],
  gear:["....sss....",".ss.sws.ss.","sswssssswss",".sssdddsss.","sssdyyydsss","swsdywydsws","sssdyyydsss",".sssdddsss.","sswssssswss",".ss.sws.ss.","....sss...."],
  book:["..vvvvvvv.",".vpppppppv","vpwwwwwppv","vppppppppv","vpwwwwpppv","vppppppppv","vvvvvvvvvv","vwwwwwwwwv",".vvvvvvv.."],
  cup:["..yyyyyyyy..","yywwwwwwwwyy","yryyyyyyryry","yryywwyyryry",".yrryyyrryy.","...rrrrrr...",".....yy.....","....ryyr....","..yyyyyyyy..",".rrrrrrrrrr."],
};
export function sprite(name,rank=0) {
  const rows=sprites[name];
  const width=Math.max(...rows.map(s=>s.length));
  const paths={};
  rows.forEach((line,y)=>{
    for(const m of line.matchAll(/([a-z])\1*/g)) {
      const color=m[1];
      paths[color]=(paths[color]||"")+`M${m.index} ${y}h${m[0].length}v1H${m.index}z`;
    }
  });
  const coat=[ink.b,"#5284c6",ink.v,"#65768e",ink.r,"#b67b24"][rank];
  return `<svg class="sprite sprite-${name}" viewBox="0 0 ${width} ${rows.length}" aria-hidden="true" shape-rendering="crispEdges">
    ${Object.entries(paths).map(([key,d])=>`<path fill="${name==="hero"&&key==="b"?coat:ink[key]}" d="${d}"/>`).join("")}
    ${name==="hero" && rank?`<path fill="${ink.y}" d="M12 15h3v2h-3zM3 14h${rank}v1H3z"/>`:""}</svg>`;
}
