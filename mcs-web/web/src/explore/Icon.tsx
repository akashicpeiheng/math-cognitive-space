const paths={
  search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  tree:'M3 5h5m4 0h9M3 12h5m4 0h9M3 19h5m4 0h9',
  filter:'M3 7h6m5 0h7M3 17h10m5 0h3M14 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  views:'M12 3l10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  share:'M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  locate:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  close:'M5 5l14 14M5 19 19 5',back:'M20 12H4m7-7-7 7 7 7',next:'M4 12h16m-7-7 7 7-7 7',
  book:'M12 6C8 3 5 4 2 4v15c3 0 6-1 10 2 4-3 7-2 10-2V4c-3 0-6-1-10 2v15',
  plus:'M12 4v16M4 12h16',less:'M4 12h16',up:'M12 20V4m-7 7 7-7 7 7'
}
export function Icon({id}:{id:keyof typeof paths}){
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[id]}/></svg>
}
