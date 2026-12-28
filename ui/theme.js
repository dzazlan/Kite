// THE LOOK OF THE LOADING SCREEN AND THE MENUS: everything to be tuned is here. A plain script in the page's head, so that the first picture already has its colours.
globalThis.THEME={
  title:['Kiteboarding','Funadhoo'],
  place:'Shaviyani Atoll, Maldives',
  thaana:'ފުނަދޫ، ށަވިޔަނި އަތޮޅު',     // Funadhoo, Shaviyani Atoll
  words:{lines:'Tensioning lines',wind:'Calibrating wind vector',ready:'Ready to launch',tap:'Tap to launch'},
  colors:{
    navy:'#08293a',      // the lower end of the loading screen, and the panels
    ocean:'#1b7478',     // its upper end
    deep:'#13475a',      // buttons and fields on the panels
    ink:'#f6fdfc',       // titles and text
    soft:'#c3dee0',      // small text
    teal:'#3ee6a6',      // the one bright colour: Launch, the wind's arrow, what is chosen
    sea:'#38c3d6',       // the other end of the ring and of the Launch button
    glass:'#0d4256',     // the frosted cards, see "glass" below
  },
  glass:{fill:.50,blur:'16px'},        // how much of the glass's colour, and how frosted. Blur costs a little speed: 0px turns it off
  fonts:{display:'Figtree,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif',text:'Figtree,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif'},
  speeds:{                             // seconds
    page:.32,            // from one view to the next
    fade:.7,             // the loading screen goes
    ring:180,            // the fine ring round the big compass turns once
    float:7,             // the rider on the compass drifts there and back
    settle:.9,           // the arrow turns to the wind
  }};
{const T=THEME,s=document.documentElement.style;for(const k in T.colors)s.setProperty('--m-'+k,T.colors[k]);for(const k in T.fonts)s.setProperty('--m-font-'+k,T.fonts[k]);for(const k in T.speeds)s.setProperty('--m-'+k,T.speeds[k]+'s');
  s.setProperty('--m-pane',`color-mix(in srgb,${T.colors.glass} ${T.glass.fill*100}%,#0000)`);s.setProperty('--m-blur',T.glass.blur);document.title=T.title.join(' ')}
