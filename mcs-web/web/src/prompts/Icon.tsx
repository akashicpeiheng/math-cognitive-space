const paths = {
  search: 'M20 20l-5-5M17 10.5A6.5 6.5 0 1 1 4 10.5a6.5 6.5 0 0 1 13 0',
  book: 'M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14',
  layers: 'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  down: 'm6 9 6 6 6-6',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  check: 'm4 12 5 5L20 6',
  close: 'M6 6l12 12M18 6 6 18',
  file: 'M14 3H5v18h14V8l-5-5Zm0 0v5h5M9 12h6M9 16h4',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  reset: 'M4 4v6h6M4 10a8.5 8.5 0 1 1 .8 6',
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
  spark: 'M12 2.5 14.3 9.7 21.5 12 14.3 14.3 12 21.5 9.7 14.3 2.5 12 9.7 9.7 12 2.5Z',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="pw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
