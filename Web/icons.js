'use strict'
// All controls use simple 24-unit paths drawn for this editor.
const iconPaths={
 home:'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9',
 undo:'M8 5 2 11l6 6M3 11h11q7 0 7 8',redo:'M16 5l6 6-6 6m5-6H10q-7 0-7 8',
 relation:'M2 15Q4 -3 19 14l2 4m-6-1 6 1 1-6M2 15h2v2H2Z',
 summary:'M2 3q4 0 4 4v2q0 3 4 3-4 0-4 3v2q0 4-4 4M13 9h9v6h-9Z',
 boundary:'M3 8V4h4m4 0h3m4 0h3v4m0 4v2m0 4v2h-4m-4 0h-3m-4 0H3v-4m0-4v-1',
 zone:'M2 6Q2 4 4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2ZM2 9h10V4',
 tag:'M2 14 14 2h6q2 0 2 2v6L10 22Zm15-7h.1',
 task:'M12 20H4q-2 0-2-2V5q0-2 2-2h14q2 0 2 2v5M6 8h9M6 13h4M13 17a4.5 4.5 0 1 0 9 0 4.5 4.5 0 0 0-9 0m2.5 0 1.4 1.5 2.8-3',
 plus:'M12 3v18M3 12h18',minus:'M4 12h16',down:'m6 9 6 6 6-6',
 share:'M8 10H5q-2 0-2 2v7q0 2 2 2h14q2 0 2-2v-7q0-2-2-2h-3M12 15V2M7 7l5-5 5 5',
 smile:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M8 9h.1m7.8 0h.1M8 14q4 5 8 0',
 panel:'M2 5q0-2 2-2h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2ZM14 3v18M17.5 8h1M17.5 12h1',
 nav:'M2 4h20v16H2ZM6 8h12M6 12h8M6 16h10',
 list:'M2 5h.6m-.6 7h.6M2 19h.6M8 5h14M8 12h14M8 19h14',
 zen:'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3',
 play:'M2 5q0-2 2-2h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM6 21h12M10 7v6l5-3Z',
 note:'M11 4H4v16h16v-8M9 15l1-4 9-9 3 3-9 9ZM17 4l3 3',
 image:'M2 5h20v14H2ZM2 16l6-6 6 6 3-3 5 5M16 9h.5',
 globe:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M2 12h20M12 2c-6 4-6 16 0 20 6-4 6-16 0-20',
 check:'M3 3h18v18H3Zm4 9 4 4 6-8',
 brush:'M5 3h14v7H5zM19 6h3v7H12v3M10 16h4v6h-4Z',
 child:'M2 5h9v6H2zM13 14h9v6h-9zM6 11v6h7',
 close:'M6 6l12 12M6 18 18 6',more:'M4 12h.3m7.5 0h.3m7.5 0h.3',
 center:'M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0M12 2v5m0 10v5M2 12h5m10 0h5',
 search:'M3 10a7 7 0 1 0 14 0 7 7 0 0 0-14 0M15 15l6 6',
 map:'M3 9h7v6H3ZM15 3h6v5h-6Zm0 13h6v5h-6ZM10 12h2V6h3M12 12v6h3'
}
function icon(k){
 if(k==='home')return '<img class="ico brand" src="Domu.svg" alt="Domu">'
 return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[k]}"/></svg>`}
