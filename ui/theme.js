// THE LOOK OF THE LOADING SCREEN AND THE MENUS: everything to be tuned is here. A plain script in the page's head, so that the first picture already has its colours.
globalThis.THEME={
  title:['Kiteboarding','Funadhoo'],   // one line each; both are set to the same width
  tagline:'Ride the wind',
  colors:{
    navy:'#061a2b',      // ground of the loading screen and the panels
    deep:'#0b3044',      // buttons and fields on it
    ink:'#f3fbfa',       // titles, text, the compass
    soft:'#a8cbd2',      // small text
    teal:'#00ffb9',      // the board's nose: Play, the wind's arrow, what is chosen
    sea:'#00544f',       // the board's tail
  },
  fonts:{display:'Anton,Impact,"Haettenschweiler","Arial Narrow Bold",sans-serif',text:'Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif'},
  rose:{loading:.30,menu:.34},         // how strongly the compass shows, 0 to 1
  speeds:{                             // seconds
    page:.22,            // from one page or panel to the next
    fade:.5,             // the loading screen goes
    ring:150,            // the compass's outer ring turns once
    sway:5,              // the wind's arrow swings there and back
    settle:1.5,          // the arrow turns to the day's wind
    gust:4.5,            // a gust runs over the compass
  }};
{const T=THEME,s=document.documentElement.style;for(const k in T.colors)s.setProperty('--m-'+k,T.colors[k]);for(const k in T.fonts)s.setProperty('--m-font-'+k,T.fonts[k]);for(const k in T.rose)s.setProperty('--m-rose-'+k,T.rose[k]);for(const k in T.speeds)s.setProperty('--m-'+k,T.speeds[k]+'s');document.title=T.title.join(' ')}
