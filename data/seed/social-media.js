'use strict';

// Phase 2 content for the Social Media & Reels section.
//
// Every entry below was checked by hand: the URL was fetched, the licence was read
// on the provider's own licence page (or terms), and the note says in plain words
// what is allowed. Nothing here is a search link or a name without a destination.
//
// Licence wording sources (read during this pass):
//   Mixkit        https://mixkit.co/license/  (four licence modals)
//   Pexels        https://www.pexels.com/license/
//   Pixabay       https://pixabay.com/service/license-summary/
//   Coverr        https://coverr.co/license
//   Google Fonts  SIL Open Font Licence 1.1 (per family)
//   Lutify.me     https://lutify.me/license/
//   Daedal        https://daedal.art/terms/  (CC0 1.0)
//   Enchanted     https://www.enchanted.media/downloads/20-free-overlays-for-video-editing/
//   ZapSplat      https://www.zapsplat.com/license/
//   Freesound     https://freesound.org/  (per-sound CC)
//   FMA           https://freemusicarchive.org/  (per-track CC)
//   Uppbeat       https://uppbeat.io/pricing
//   CapCut        https://www.capcut.com/clause/material-license-agreement
//   Freevisuals   https://www.freevisuals.net/terms-of-service
//   Spotlight FX  https://spotlightfx.com/license

const LIC = {
  mixkitVideo:
    'Mixkit Stock Video Free Licence: free for commercial and personal projects, no attribution required. You may not redistribute the clips as stock or inside a template.',
  mixkitTemplate:
    'Mixkit Video Templates Free Licence: free for commercial and personal projects, no attribution required. You may not redistribute the templates as your own stock or template.',
  mixkitSfx:
    'Mixkit Sound Effects Free Licence: free for commercial use, no attribution required. Sounds may not be redistributed on their own or inside a template.',
  mixkitMusic:
    'Mixkit Stock Music Free Licence: free for YouTube, social posts, podcasts and online ads, no attribution required. Not licensed for TV/radio broadcast, CDs/DVDs or video games.',
  pexels:
    'Pexels Licence: free for commercial and personal use, attribution not required. You may not resell or redistribute the clips as stock.',
  pixabay:
    'Pixabay Content Licence: free for commercial use, attribution not required. You may not redistribute the files as they are.',
  coverr: 'Coverr Licence: free for commercial and personal projects. Credit is appreciated but not required.',
  ofl: 'SIL Open Font Licence 1.1: free for commercial use, modification and embedding. The font files may not be sold on their own.',
  lutify:
    'Creative Commons BY-SA 4.0: commercial use allowed with credit to Lutify.me. A LUT pack you build from them must carry the same licence.',
  daedal: 'CC0 1.0: commercial use, modification and redistribution allowed, no credit required.',
  enchanted:
    'Free for commercial use including monetised YouTube. Credit Enchanted Media and do not re-host the files.',
  zapsplat:
    'ZapSplat Standard Licence (free tier): commercial and broadcast use allowed with credit to ZapSplat. MP3 only on the free tier.',
  freesound: 'Each sound carries its own Creative Commons licence — filter for CC0 when you need no attribution.',
  fma: 'Each track carries its own Creative Commons licence — check the track page before publishing.',
  uppbeat:
    'Uppbeat free tier: 3 downloads a month, for your own channels, with credit. Client and commercial work needs a paid plan.',
  capcutTemplate:
    'CapCut Materials Licence: free materials are for personal, non-commercial use. Commercial use only for items marked “commercial use”, and edits must be made inside CapCut.',
  capcutTool:
    'CapCut terms: the editor and its built-in materials are free to use. CapCut-owned materials carry the same personal/commercial split as the Materials Licence.',
  freevisuals:
    'Freevisuals Free Asset Licence: free for personal and commercial projects. You may not resell or redistribute the files.',
  spotlight:
    'Spotlight FX free asset licence: personal and commercial use, no attribution required. You may not resell the assets themselves.'
};

const S = 'social-media';

const ENTRIES = [
  // ---------------------------------------------------------------- transitions
  {
    section: S,
    category: 'Transitions',
    title: 'Mixkit — Free Premiere Pro Transitions',
    summary: 'Ready-made transition templates for Premiere Pro, drag straight onto the cut.',
    description:
      'A free library of Premiere Pro transition templates: glitches, zooms, slides, light sweeps and clean cuts. Download the template, drop it on the timeline between two clips, and it animates itself.',
    kind: 'template',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'transitions, premiere pro, mogrt, reels',
    official_url: 'https://mixkit.co/free-premiere-pro-templates/transitions/',
    download_url: 'https://mixkit.co/free-premiere-pro-templates/transitions/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Transitions',
    title: 'Mixkit — Free After Effects Transitions',
    summary: 'Transition project files for After Effects, no plugins needed.',
    description:
      'Free After Effects transition templates covering glitch, warp, zoom and light transitions. Each one is a project file you open, drop your clips into, and render.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects'],
    tags: 'transitions, after effects, glitch',
    official_url: 'https://mixkit.co/free-after-effects-templates/transitions/',
    download_url: 'https://mixkit.co/free-after-effects-templates/transitions/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Transitions',
    title: 'Mixkit — Free DaVinci Resolve Transitions',
    summary: 'Transition templates built for DaVinci Resolve editors.',
    description:
      'Free transition templates for DaVinci Resolve, including glitch, zoom, light and slide transitions. Import into Resolve and apply between clips on the timeline.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['DaVinci Resolve'],
    tags: 'transitions, davinci resolve',
    official_url: 'https://mixkit.co/free-davinci-resolve-templates/transitions/',
    download_url: 'https://mixkit.co/free-davinci-resolve-templates/transitions/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Transitions',
    title: 'Mixkit — Free Final Cut Pro Transitions',
    summary: 'Transition templates for Final Cut Pro timelines.',
    description:
      'Free Final Cut Pro transition templates: glitch, zoom, light leak and clean slide transitions that install into the FCP effects browser.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['Final Cut Pro'],
    tags: 'transitions, final cut pro',
    official_url: 'https://mixkit.co/free-final-cut-pro-templates/transitions/',
    download_url: 'https://mixkit.co/free-final-cut-pro-templates/transitions/',
    license: LIC.mixkitTemplate
  },

  // ---------------------------------------------------------------- trending effects
  {
    section: S,
    category: 'Trending Effects',
    title: 'Mixkit — Free Video Templates (effects and openers)',
    summary: 'The full free template library: effect-driven openers, titles and transitions.',
    description:
      'Mixkit’s whole free template library in one place, filtered by software and effect type. Useful when a trend lands and you need a matching effect fast rather than building it from scratch.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'Final Cut Pro'],
    tags: 'effects, templates, openers, trends',
    official_url: 'https://mixkit.co/free-video-templates/',
    download_url: 'https://mixkit.co/free-video-templates/',
    license: LIC.mixkitTemplate
  },

  // ---------------------------------------------------------------- capcut / tiktok
  {
    section: S,
    category: 'TikTok Templates',
    title: 'CapCut — Template Library',
    summary: 'CapCut’s own template library: the source of most trending TikTok formats.',
    description:
      'The official CapCut template library. Templates are applied inside CapCut and exported from it — you cannot download a project file. Most items are personal-use only; ones marked “commercial use” are cleared for client work.',
    kind: 'template',
    price: 'freemium',
    price_note: 'Free with a CapCut account; some templates are paid',
    format: 'MP4',
    software: ['CapCut'],
    tags: 'capcut, tiktok, templates, reels',
    official_url: 'https://www.capcut.com/',
    download_url: 'https://www.capcut.com/template',
    license: LIC.capcutTemplate
  },
  {
    section: S,
    category: 'Captions & Subtitles Presets',
    title: 'CapCut — Auto Captions',
    summary: 'Automatic speech-to-captions inside CapCut, styled with CapCut caption presets.',
    description:
      'CapCut’s auto-caption tool transcribes a clip and lays the captions on the timeline, where its caption presets style them. Fastest route for a talking-head Reel that needs burned-in captions.',
    kind: 'tool',
    price: 'freemium',
    price_note: 'Free tool; some styles need CapCut Pro',
    format: '',
    software: ['CapCut'],
    tags: 'captions, subtitles, capcut, reels',
    official_url: 'https://www.capcut.com/',
    download_url: 'https://www.capcut.com/tools/auto-caption-generator',
    license: LIC.capcutTool
  },

  // ---------------------------------------------------------------- sfx
  {
    section: S,
    category: 'Sound Effects (SFX)',
    title: 'Mixkit — Free Sound Effects',
    summary: 'Thousands of free SFX: whooshes, clicks, risers, impacts and UI sounds.',
    description:
      'A large free SFX library with clean categories — transitions, UI, impacts, ambience. Downloads are WAV/MP3 files, no account needed.',
    kind: 'audio',
    price: 'free',
    format: 'WAV',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'sfx, whoosh, impact, transitions',
    official_url: 'https://mixkit.co/free-sound-effects/',
    download_url: 'https://mixkit.co/free-sound-effects/',
    license: LIC.mixkitSfx
  },
  {
    section: S,
    category: 'Sound Effects (SFX)',
    title: 'Pixabay — Sound Effects',
    summary: 'Over 130,000 free sound effects, no attribution required.',
    description:
      'Community-uploaded SFX library covering everyday sounds, foley, ambience and effects. Search by keyword, preview in the browser, download the MP3.',
    kind: 'audio',
    price: 'free',
    format: 'MP3',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'sfx, foley, ambience',
    official_url: 'https://pixabay.com/',
    download_url: 'https://pixabay.com/sound-effects/',
    license: LIC.pixabay
  },
  {
    section: S,
    category: 'Sound Effects (SFX)',
    title: 'ZapSplat — Free Sound Effects',
    summary: '160,000+ human-made SFX with a clear free commercial licence.',
    description:
      'A long-running SFX library with 750+ packs. The free tier gives MP3 downloads and explicitly allows commercial and broadcast use as long as you credit ZapSplat.',
    kind: 'audio',
    price: 'freemium',
    price_note: 'Free with credit; paid tiers remove the credit and add WAV',
    format: 'MP3',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'sfx, broadcast, packs',
    official_url: 'https://www.zapsplat.com/',
    download_url: 'https://www.zapsplat.com/',
    license: LIC.zapsplat
  },
  {
    section: S,
    category: 'Sound Effects (SFX)',
    title: 'Freesound — Creative Commons sound library',
    summary: 'Huge CC sound database; filter by licence before you download.',
    description:
      'Freesound is a community library where every upload carries its own Creative Commons licence. Filter for CC0 when you need commercial use without credit, or CC BY when a credit line is fine.',
    kind: 'audio',
    price: 'free',
    format: 'WAV',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'sfx, creative commons, cc0',
    official_url: 'https://freesound.org/',
    download_url: 'https://freesound.org/',
    license: LIC.freesound
  },

  // ---------------------------------------------------------------- music
  {
    section: S,
    category: 'Trending Music Resources',
    title: 'Mixkit — Free Stock Music',
    summary: 'Free background tracks for Reels, Shorts and ads, no attribution.',
    description:
      'A free music library organised by mood and genre. Licensed for social posts, YouTube, podcasts and online ads — not for TV/radio broadcast, discs or games.',
    kind: 'audio',
    price: 'free',
    format: 'MP3',
    software: ['Premiere Pro', 'CapCut', 'DaVinci Resolve', 'Final Cut Pro'],
    tags: 'music, background, reels',
    official_url: 'https://mixkit.co/free-stock-music/',
    download_url: 'https://mixkit.co/free-stock-music/',
    license: LIC.mixkitMusic
  },
  {
    section: S,
    category: 'Trending Music Resources',
    title: 'Pixabay — Royalty Free Music',
    summary: 'Free tracks for social video, no attribution required.',
    description:
      'A large royalty-free music library with genre and mood browsing. Tracks download as MP3 and are covered by the Pixabay Content Licence for commercial use.',
    kind: 'audio',
    price: 'free',
    format: 'MP3',
    software: ['Premiere Pro', 'CapCut', 'DaVinci Resolve', 'Final Cut Pro'],
    tags: 'music, royalty free, background',
    official_url: 'https://pixabay.com/',
    download_url: 'https://pixabay.com/music/',
    license: LIC.pixabay
  },
  {
    section: S,
    category: 'Trending Music Resources',
    title: 'Uppbeat — Free music for creators',
    summary: 'Curated tracks for YouTube and social; free tier needs a credit.',
    description:
      'A creator-focused music library with a genuinely usable free tier: three downloads a month for your own channels, with a credit in the description. Client work needs a paid plan.',
    kind: 'audio',
    price: 'freemium',
    price_note: 'Free 3 downloads/month with credit · paid plans for client work',
    format: 'MP3',
    software: ['Premiere Pro', 'CapCut', 'DaVinci Resolve', 'Final Cut Pro'],
    tags: 'music, youtube, creators',
    official_url: 'https://uppbeat.io/',
    download_url: 'https://uppbeat.io/',
    license: LIC.uppbeat
  },
  {
    section: S,
    category: 'Trending Music Resources',
    title: 'Free Music Archive',
    summary: 'Independent music under Creative Commons, per-track licensing.',
    description:
      'A curated archive of independent music where each track states its own Creative Commons licence. Read the track page before you publish: some allow commercial use, some do not.',
    kind: 'audio',
    price: 'free',
    format: 'MP3',
    software: ['Premiere Pro', 'CapCut', 'DaVinci Resolve', 'Final Cut Pro'],
    tags: 'music, creative commons, independent',
    official_url: 'https://freemusicarchive.org/',
    download_url: 'https://freemusicarchive.org/',
    license: LIC.fma
  },

  // ---------------------------------------------------------------- text animations
  {
    section: S,
    category: 'Text Animations',
    title: 'Mixkit — Free Premiere Pro Text Animation Presets',
    summary: 'Animated text templates for Premiere Pro: kinetic type, reveals, kinetic captions.',
    description:
      'A free set of animated text templates for Premiere Pro. Each one is a template you drop on the timeline and edit the text of — no keyframing from scratch.',
    kind: 'template',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'text, kinetic typography, titles, reels',
    official_url: 'https://mixkit.co/free-premiere-pro-templates/text-animation/',
    download_url: 'https://mixkit.co/free-premiere-pro-templates/text-animation/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Text Animations',
    title: 'Spotlight FX — Free Text Animations',
    summary: 'Free animated titles, lower thirds and kinetic type for AE and Premiere.',
    description:
      'A free section of animated text assets that work in After Effects and Premiere Pro, built to be re-proportioned for any aspect ratio — vertical included.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects', 'Premiere Pro'],
    tags: 'text, titles, lower thirds, kinetic',
    official_url: 'https://spotlightfx.com/',
    download_url: 'https://spotlightfx.com/free/texts',
    license: LIC.spotlight
  },
  {
    section: S,
    category: 'Text Animations',
    title: 'Freevisuals — Free Premiere Pro Text Presets',
    summary: 'Kinetic typography, typewriter and word-highlight presets for Premiere.',
    description:
      'A free collection of Premiere Pro text presets: kinetic type, smooth reveals, bouncing words, typewriter effects and word highlights. Import and drag onto the timeline.',
    kind: 'preset',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'text presets, kinetic, typewriter',
    official_url: 'https://www.freevisuals.net/',
    download_url: 'https://www.freevisuals.net/adobe-premiere-pro/text-presets',
    license: LIC.freevisuals
  },
  {
    section: S,
    category: 'Text Animations',
    title: 'Mixkit — Free Premiere Pro Titles',
    summary: 'Title templates for Premiere Pro, including animated lower thirds.',
    description:
      'Free Premiere Pro title templates: openers, lower thirds and animated titles that you edit inline. Useful as a base when a client wants a title card today.',
    kind: 'template',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'titles, lower thirds, premiere pro',
    official_url: 'https://mixkit.co/free-premiere-pro-templates/titles/',
    download_url: 'https://mixkit.co/free-premiere-pro-templates/titles/',
    license: LIC.mixkitTemplate
  },

  // ---------------------------------------------------------------- captions
  {
    section: S,
    category: 'Captions & Subtitles Presets',
    title: 'Mixkit — Free Premiere Pro Text Presets',
    summary: 'Text and caption presets for Premiere Pro, styled and ready to type into.',
    description:
      'A free set of text presets for Premiere Pro that covers the plain, readable styles most social captions need — clean sans, boxed and outline variants.',
    kind: 'preset',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'captions, subtitles, text presets',
    official_url: 'https://mixkit.co/free-premiere-pro-templates/text/',
    download_url: 'https://mixkit.co/free-premiere-pro-templates/text/',
    license: LIC.mixkitTemplate
  },

  // ---------------------------------------------------------------- fonts
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Cairo — Arabic + Latin sans',
    summary: 'A clean Arabic/Latin family that holds up in captions and lower thirds.',
    description:
      'Cairo pairs Arabic and Latin in one family, with weights from ExtraLight to Black. The go-to for bilingual Reels where Arabic and English sit on the same frame.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'arabic, font, sans, bilingual',
    official_url: 'https://fonts.google.com/specimen/Cairo',
    download_url: 'https://fonts.google.com/specimen/Cairo',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Tajawal — Arabic + Latin sans',
    summary: 'Geometric Arabic family with seven weights, good for bold captions.',
    description:
      'Tajawal is a modern geometric Arabic family with matching Latin. Its heavier weights work well for the big, short captions that Reels and Shorts rely on.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'arabic, font, geometric, captions',
    official_url: 'https://fonts.google.com/specimen/Tajawal',
    download_url: 'https://fonts.google.com/specimen/Tajawal',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Almarai — Arabic sans',
    summary: 'Light, readable Arabic for subtitles and long caption runs.',
    description:
      'Almarai is a light-to-bold Arabic sans that stays legible at small sizes, which makes it a good subtitle face when a clip has a lot of text.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'arabic, font, subtitles',
    official_url: 'https://fonts.google.com/specimen/Almarai',
    download_url: 'https://fonts.google.com/specimen/Almarai',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Noto Kufi Arabic',
    summary: 'Kufi-styled Arabic with a strong graphic presence for titles.',
    description:
      'A Kufi-flavoured Arabic family from Google’s Noto project. Angular and confident — better for titles and stings than for body captions.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'arabic, font, kufi, titles',
    official_url: 'https://fonts.google.com/specimen/Noto+Kufi+Arabic',
    download_url: 'https://fonts.google.com/specimen/Noto+Kufi+Arabic',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'IBM Plex Sans Arabic',
    summary: 'Corporate-clean Arabic and Latin, built for UI-grade legibility.',
    description:
      'IBM’s open Arabic family with matching Latin. Neutral and precise, which suits brand and explainer work more than loud social trends.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'arabic, font, corporate, brand',
    official_url: 'https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic',
    download_url: 'https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Rubik — rounded Latin with Arabic support',
    summary: 'Rounded, friendly family that reads well over video.',
    description:
      'Rubik has slightly rounded corners and a wide weight range, plus Arabic coverage. A safe pick for captions that need to feel modern without being loud.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'font, rounded, captions, arabic support',
    official_url: 'https://fonts.google.com/specimen/Rubik',
    download_url: 'https://fonts.google.com/specimen/Rubik',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Amiri — Arabic serif (Naskh)',
    summary: 'Classical Naskh serif for quotes, poetry and editorial Arabic.',
    description:
      'Amiri revives the Naskh style used in Arabic book printing. Not a caption face — it is what you reach for when the Arabic text is the point, such as a quote card or a Ramadan piece.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'arabic, font, serif, naskh',
    official_url: 'https://fonts.google.com/specimen/Amiri',
    download_url: 'https://fonts.google.com/specimen/Amiri',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Reem Kufi — Arabic display',
    summary: 'Geometric Kufi display face for logos, stingers and big titles.',
    description:
      'Reem Kufi is a geometric Kufi built for display sizes. Strong enough to carry a channel logo or an opening title on its own.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'arabic, font, display, kufi',
    official_url: 'https://fonts.google.com/specimen/Reem+Kufi',
    download_url: 'https://fonts.google.com/specimen/Reem+Kufi',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Bebas Neue — condensed display',
    summary: 'The condensed all-caps face behind a thousand thumbnails.',
    description:
      'Bebas Neue is the condensed uppercase display face that became a YouTube and Reels default. Tall, tight and readable at thumbnail size.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'font, display, condensed, thumbnail',
    official_url: 'https://fonts.google.com/specimen/Bebas+Neue',
    download_url: 'https://fonts.google.com/specimen/Bebas+Neue',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Inter — neutral UI sans',
    summary: 'A clean neutral sans that behaves at every size on screen.',
    description:
      'Inter was designed for screens and it shows: even spacing, clear shapes, wide weight range. A dependable caption and lower-third face for English.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'font, sans, captions, ui',
    official_url: 'https://fonts.google.com/specimen/Inter',
    download_url: 'https://fonts.google.com/specimen/Inter',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Anton — heavy display',
    summary: 'Very heavy condensed display for impact titles and hooks.',
    description:
      'Anton is a single-weight, very heavy condensed face. It exists for the first two seconds of a Reel: a short, loud hook line that has to land immediately.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'font, display, heavy, hook',
    official_url: 'https://fonts.google.com/specimen/Anton',
    download_url: 'https://fonts.google.com/specimen/Anton',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Montserrat — geometric sans',
    summary: 'Wide geometric sans with many weights, good for brand-safe captions.',
    description:
      'Montserrat’s geometric shapes and nine weights make it a safe brand face: light for editorial captions, black for statement titles.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'font, geometric, brand, captions',
    official_url: 'https://fonts.google.com/specimen/Montserrat',
    download_url: 'https://fonts.google.com/specimen/Montserrat',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Oswald — condensed sans',
    summary: 'Condensed sans that fits long headlines into a vertical frame.',
    description:
      'Oswald is condensed enough to fit a full headline into a 9:16 frame without shrinking it into unreadable territory. A practical vertical-video workhorse.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'font, condensed, headlines, vertical',
    official_url: 'https://fonts.google.com/specimen/Oswald',
    download_url: 'https://fonts.google.com/specimen/Oswald',
    license: LIC.ofl
  },
  {
    section: S,
    category: 'Social Media Fonts',
    title: 'Archivo Black — heavy grotesque',
    summary: 'One heavy weight for loud, single-line statements.',
    description:
      'Archivo Black is a single very heavy weight. Use it for one line that has to shout — a price, a warning, a punchline — not for running text.',
    kind: 'font',
    price: 'free',
    format: 'TTF',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Photoshop'],
    tags: 'font, heavy, statement, display',
    official_url: 'https://fonts.google.com/specimen/Archivo+Black',
    download_url: 'https://fonts.google.com/specimen/Archivo+Black',
    license: LIC.ofl
  },

  // ---------------------------------------------------------------- LUTs
  {
    section: S,
    category: 'Color Presets & LUTs',
    title: 'Lutify.me — Free Cinematic LUTs',
    summary: 'Free .cube LUTs from a commercial grading pack, CC BY-SA licensed.',
    description:
      'Sample LUTs from Lutify.me’s commercial packs, released free under Creative Commons BY-SA 4.0. Drop them on a clip in Resolve, Premiere or Final Cut and adjust the intensity.',
    kind: 'preset',
    price: 'free',
    format: 'CUBE',
    software: ['DaVinci Resolve', 'Premiere Pro', 'Final Cut Pro', 'Photoshop'],
    tags: 'lut, color grading, cinematic',
    official_url: 'https://lutify.me/',
    download_url: 'https://lutify.me/free-luts/',
    license: LIC.lutify
  },
  {
    section: S,
    category: 'Color Presets & LUTs',
    title: 'DAEDAL — Free LUT Collection',
    summary: 'Procedurally generated LUTs released under CC0, no credit needed.',
    description:
      'A free LUT collection from DAEDAL, generated procedurally and released under CC0 1.0 — usable in commercial and client work with no attribution and no strings.',
    kind: 'preset',
    price: 'free',
    format: 'CUBE',
    software: ['DaVinci Resolve', 'Premiere Pro', 'Final Cut Pro'],
    tags: 'lut, cc0, color grading',
    official_url: 'https://daedal.art/',
    download_url: 'https://daedal.art/luts/',
    license: LIC.daedal
  },

  // ---------------------------------------------------------------- overlays
  {
    section: S,
    category: 'Vertical Video Overlays',
    title: 'Mixkit — Free Stock Video Overlays',
    summary: 'Overlay footage you can drop above the cut: light, texture, particles.',
    description:
      'Free overlay clips from Mixkit’s stock library — light leaks, particles and texture passes. Put one on a track above the edit and set the blend mode.',
    kind: 'asset',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'overlay, light leak, particles, texture',
    official_url: 'https://mixkit.co/free-stock-video/overlay/',
    download_url: 'https://mixkit.co/free-stock-video/overlay/',
    license: LIC.mixkitVideo
  },
  {
    section: S,
    category: 'Vertical Video Overlays',
    title: 'Enchanted Media — 20 Free Overlays',
    summary: 'Twenty popular overlay effects, free with a credit.',
    description:
      'A free pack of 20 video overlays — light, dust, glitch and texture effects — cleared for broadcast, film and monetised online use with a credit to Enchanted Media.',
    kind: 'asset',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'overlays, pack, free, credit',
    official_url: 'https://www.enchanted.media/',
    download_url: 'https://www.enchanted.media/downloads/20-free-overlays-for-video-editing/',
    license: LIC.enchanted
  },
  {
    section: S,
    category: 'Vertical Video Overlays',
    title: 'DAEDAL — Free Film Overlays (grain, leaks, flares)',
    summary: 'Film grain, light leaks and flares, CC0 and free to redistribute.',
    description:
      'Procedural film grain, light leaks, burns, bokeh and flares from DAEDAL, released under CC0 1.0. Because it is CC0, these can even be re-hosted — most free packs cannot.',
    kind: 'asset',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'Final Cut Pro'],
    tags: 'film grain, light leaks, flares, cc0',
    official_url: 'https://daedal.art/',
    download_url: 'https://daedal.art/film-assets/',
    license: LIC.daedal
  },

  // ---------------------------------------------------------------- green screen
  {
    section: S,
    category: 'Green Screen Assets',
    title: 'Mixkit — Free Green Screen Footage',
    summary: 'Green screen clips ready to key: smoke, hands, objects and effects.',
    description:
      'Free green screen stock clips for keying in any NLE. Useful for adding a reaction element, a hand holding a product, or a smoke pass without shooting it.',
    kind: 'asset',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'green screen, chroma key, footage',
    official_url: 'https://mixkit.co/free-stock-video/green-screen/',
    download_url: 'https://mixkit.co/free-stock-video/green-screen/',
    license: LIC.mixkitVideo
  },

  // ---------------------------------------------------------------- motion graphics
  {
    section: S,
    category: 'Motion Graphics',
    title: 'Mixkit — Free After Effects Templates',
    summary: 'Motion graphics project files for After Effects, free for commercial use.',
    description:
      'Free After Effects project templates for motion graphics: slideshows, titles, transitions and openers. Open the project, replace the content, render.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects'],
    tags: 'motion graphics, after effects, templates',
    official_url: 'https://mixkit.co/free-after-effects-templates/',
    download_url: 'https://mixkit.co/free-after-effects-templates/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Motion Graphics',
    title: 'Freevisuals — Free After Effects Templates',
    summary: 'Free AE templates for social and brand motion graphics.',
    description:
      'A free section of After Effects templates aimed at social and brand work — openers, lower thirds and graphic packs that you restyle to the brand.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects'],
    tags: 'motion graphics, after effects, brand',
    official_url: 'https://www.freevisuals.net/',
    download_url: 'https://www.freevisuals.net/adobe-after-effects/templates',
    license: LIC.freevisuals
  },

  // ---------------------------------------------------------------- background videos
  {
    section: S,
    category: 'Background Videos',
    title: 'Mixkit — Free Stock Video',
    summary: 'Free 4K and HD stock clips with no watermark, no attribution.',
    description:
      'Mixkit’s free stock video library, organised by category and mood. Clips download without a watermark and are licensed for commercial use.',
    kind: 'footage',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'stock footage, background, 4k',
    official_url: 'https://mixkit.co/free-stock-video/',
    download_url: 'https://mixkit.co/free-stock-video/',
    license: LIC.mixkitVideo
  },
  {
    section: S,
    category: 'Background Videos',
    title: 'Pexels — Free Stock Videos',
    summary: 'Large free video library, no attribution, commercial use allowed.',
    description:
      'Pexels hosts a very large free video library with strong coverage of people, places and everyday scenes. Downloads are free and need no credit.',
    kind: 'footage',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'stock footage, pexels, free',
    official_url: 'https://www.pexels.com/',
    download_url: 'https://www.pexels.com/videos/',
    license: LIC.pexels
  },
  {
    section: S,
    category: 'Background Videos',
    title: 'Pixabay — Free Stock Video',
    summary: 'Free clips and loops for backgrounds, no attribution.',
    description:
      'Pixabay’s video library, with plenty of abstract loops and background plates that work well behind text in vertical edits.',
    kind: 'footage',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'stock footage, loops, background',
    official_url: 'https://pixabay.com/',
    download_url: 'https://pixabay.com/videos/',
    license: LIC.pixabay
  },
  {
    section: S,
    category: 'Background Videos',
    title: 'Coverr — Free Stock Video',
    summary: 'Free footage and backgrounds with a plain, permissive licence.',
    description:
      'Coverr publishes free stock footage and backgrounds under a licence that allows commercial use with no credit required. Good for clean, modern background plates.',
    kind: 'footage',
    price: 'free',
    format: 'MP4',
    software: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'CapCut', 'Final Cut Pro'],
    tags: 'stock footage, background, coverr',
    official_url: 'https://coverr.co/',
    download_url: 'https://coverr.co/stock-video-footage',
    license: LIC.coverr
  },

  // ---------------------------------------------------------------- intros & outros
  {
    section: S,
    category: 'Intro & Outro Templates',
    title: 'Mixkit — Free Premiere Pro Openers',
    summary: 'Opener templates for Premiere Pro: fast intros for a series.',
    description:
      'Free Premiere Pro opener templates built for short intros — logo stings, quick montages and title cards you can reuse across a series.',
    kind: 'template',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'intro, opener, outro, premiere pro',
    official_url: 'https://mixkit.co/free-premiere-pro-templates/openers/',
    download_url: 'https://mixkit.co/free-premiere-pro-templates/openers/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Intro & Outro Templates',
    title: 'Mixkit — Free After Effects Logo Reveals',
    summary: 'Logo reveal templates for After Effects.',
    description:
      'Free After Effects logo reveal templates — the short branded sting at the end of a Reel or the start of a YouTube video.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects'],
    tags: 'logo reveal, outro, after effects',
    official_url: 'https://mixkit.co/free-after-effects-templates/logo/',
    download_url: 'https://mixkit.co/free-after-effects-templates/logo/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Intro & Outro Templates',
    title: 'Mixkit — Free After Effects Openers',
    summary: 'Opener project files for After Effects.',
    description:
      'Free After Effects opener templates for intros that need more motion than a title card: transitions, reveals and short montage sequences.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects'],
    tags: 'intro, opener, after effects',
    official_url: 'https://mixkit.co/free-after-effects-templates/openers/',
    download_url: 'https://mixkit.co/free-after-effects-templates/openers/',
    license: LIC.mixkitTemplate
  },

  // ---------------------------------------------------------------- premiere presets
  {
    section: S,
    category: 'Premiere Pro Presets',
    title: 'Mixkit — Free Premiere Pro Templates',
    summary: 'The full free Premiere Pro template library in one place.',
    description:
      'Mixkit’s complete Premiere Pro template collection: transitions, titles, openers and slideshows, all downloadable as templates and editable inside Premiere.',
    kind: 'template',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'premiere pro, templates, presets',
    official_url: 'https://mixkit.co/free-premiere-pro-templates/',
    download_url: 'https://mixkit.co/free-premiere-pro-templates/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'Premiere Pro Presets',
    title: 'Mixkit — Free Premiere Pro Logo Templates',
    summary: 'Logo stings and brand animations for Premiere Pro.',
    description:
      'Free Premiere Pro logo templates: animated brand marks for intros, outros and sponsored segments, editable inside Premiere without After Effects.',
    kind: 'template',
    price: 'free',
    format: 'MOGRT',
    software: ['Premiere Pro'],
    tags: 'logo, premiere pro, brand',
    official_url: 'https://mixkit.co/free-premiere-pro-templates/logo/',
    download_url: 'https://mixkit.co/free-premiere-pro-templates/logo/',
    license: LIC.mixkitTemplate
  },

  // ---------------------------------------------------------------- after effects presets
  {
    section: S,
    category: 'After Effects Presets',
    title: 'Mixkit — Free After Effects Titles',
    summary: 'Title templates for After Effects, editable text layers.',
    description:
      'Free After Effects title templates: animated headings, lower thirds and typographic stings. Text stays editable after you open the project.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects'],
    tags: 'titles, after effects, typography',
    official_url: 'https://mixkit.co/free-after-effects-templates/titles/',
    download_url: 'https://mixkit.co/free-after-effects-templates/titles/',
    license: LIC.mixkitTemplate
  },
  {
    section: S,
    category: 'After Effects Presets',
    title: 'Mixkit — Free After Effects Slideshows',
    summary: 'Slideshow project files for After Effects.',
    description:
      'Free After Effects slideshow templates for photo and product sequences — a common shape for carousel-style Reels and brand recaps.',
    kind: 'template',
    price: 'free',
    format: 'ZIP',
    software: ['After Effects'],
    tags: 'slideshow, after effects, carousel',
    official_url: 'https://mixkit.co/free-after-effects-templates/slideshow/',
    download_url: 'https://mixkit.co/free-after-effects-templates/slideshow/',
    license: LIC.mixkitTemplate
  },

];

module.exports = { ENTRIES };
