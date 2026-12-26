// Original architectural illustration, scalable without external images.
function city(){
 const seq=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
 const tower=(x,y,w,h,floors,open)=>`<g transform="translate(${x} ${y}) scale(${w/100} ${h/(floors*13)})" stroke="#8afae4" stroke-width=".65" stroke-linejoin="round">
  <path fill="url(#glass)" d="M0 7L58 -6L100 4V${floors*13+18}H0Z"/>
  <path fill="#08253e" opacity=".72" d="M58 -6L100 4V${floors*13+18}H58Z"/>
  ${seq(8,i=>`<path opacity=".54" d="M${i*7.25} ${7-i*1.625}v${floors*13+12}"/>`)}
  ${seq(6,i=>`<path opacity=".38" d="M${58+i*7} ${-6+i*1.666}v${floors*13+12}"/>`)}
  ${seq(floors,i=>`<path fill="${i<open?'#75dacf':'#117385'}" d="M-2 ${7+13*i}l60 -13 44 10v2l-44 -10 -60 13Z"/>
   <path opacity=".35" d="M0 ${12+13*i}l58 -13 42 10" fill="none"/>`)}
  <path fill="#2c929a" d="M-2 7l43 -11 17 -2 44 10 -43 5Z"/>
  ${open?seq(8,i=>`<path d="M${i*8} ${7-i*1.7}v-12m1 12v-13" />`):''}
 </g>`
 const crane=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="#8df5dd" stroke-width="1.3">
  <path d="M-6 240V-4H6V240 M-6 -3L0 -39 6 -3 M-154 -4L0 -39 64 -4 M-88 -5L0 -39 39 -3"/>
  ${seq(19,i=>`<path d="M-6 ${i*13}l12 13h-12l12 -13Z" opacity=".65"/>`)}
  <path d="M-159 3L-147 -5H69V3Z" fill="#1a7480"/>
  ${seq(18,i=>`<path d="M${-147+i*12} -5l6 8 6 -8"/>`)}
  <path d="M-7 -8h15v18h-15zM-20 4h13v12h-13z" fill="#d3fff3"/>
  <path d="M-18 5h9v6h-9z" fill="#114357" stroke="none"/>
  <path d="M46 4h19v13H46Z" fill="#58c3ba"/>
  <g class="hook"><path d="M-123 3v47l4 5 4 -5V3M-120 55v5q1 4 4 0"/>
   <path d="M-122 51h6l-2 6h-2Z" fill="#f5ce71" stroke="#f5ce71"/></g>
  <circle cy="-40" r="2.3" fill="#ffcb7a" stroke="none"/>
 </g>`
 return `<svg class="sky" viewBox="0 0 660 230" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="glass" x2="0" y2="1"><stop stop-color="#1d8e95"/><stop offset="1" stop-color="#082a41"/></linearGradient>
 <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse"><path stroke="#82dce1" stroke-opacity=".14" d="M0 30V0H30" fill="none"/></pattern></defs>
 <path fill="url(#grid)" d="M0 0H660V230H0Z"/>
 <g fill="#97f7ef" opacity=".17">${seq(32,i=>`<rect x="${i*22}" y="${138+Math.sin(i*13)*29}" width="19" height="140"/>`)}</g>
 <g opacity=".55">${crane(230,103,.63)}${tower(267,111,62,137,12,1)}${tower(592,75,74,172,14,0)}${tower(173,174,78,80,6,2)}</g>
 ${crane(477,56,1.14)}${tower(500,125,117,134,8,0)}${tower(343,101,115,160,10,3)}${tower(291,179,99,87,5,1)}${tower(420,194,140,80,4,2)}
 <path d="M26 228L395 123 659 176 M156 230L503 166 659 198 M346 230L590 201" fill="none" stroke="#9df6e9" opacity=".34" stroke-width=".7"/>
 </svg>`
}
function building(art){
 const t=['#3d798d','#448879','#a27148','#576198'][art]
 const shape=[
 '<path d="M8 38V15L24 7L36 12V38 M24 7V38" /><path d="M11 18l10-5m-10 10 10-5m-10 10 10-5m-10 10 10-5M28 14l5 2m-5 3 5 2m-5 3 5 2m-5 3 5 2"/>',
 '<path d="M6 24L19 11 32 24M12 19V36H36V20L27 11H19M26 19V36M17 36V26H22V36M29 26h4v4h-4z"/>',
 '<path d="M6 35V18l17-8 16 8v17ZM11 35V22h22v13M11 27h22M11 31h22M20 16h5"/>',
 '<path d="M6 35V16H16V10H37V35Z M16 16H37M11 22H32M11 28H32M16 16V35M24 16V35"/>'][art]
 return `<svg class="thumb" viewBox="0 0 44 44" style="background:${t}" fill="none" stroke="#fff" stroke-linejoin="round" stroke-width="1.35"><path d="M0 40L44 4V44H0Z" fill="#fff" stroke="none" opacity=".13"/>${shape}</svg>`
}
