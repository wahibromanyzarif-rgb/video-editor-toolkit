'use strict';

// Taxonomy for VIDEO EDITOR ULTIMATE TOOLKIT.
// Structure only: the five specialties, the categories the brief lists, the
// central asset-library taxonomy and the software list used by filters.
// Resources are never seeded here - the library starts empty on purpose.

const SECTIONS = [
  {
    slug: 'social-media',
    name: 'Social Media & Reels Editor',
    short_name: 'Social & Reels',
    icon: 'reels',
    tagline: 'Vertical video, built to stop the scroll.',
    description:
      'Templates, transitions, captions, fonts and SFX for Instagram Reels, TikTok and YouTube Shorts editors.',
    categories: [
      'Instagram Reels Templates',
      'TikTok Templates',
      'YouTube Shorts Templates',
      'Transitions',
      'Trending Effects',
      'Sound Effects (SFX)',
      'Trending Music Resources',
      'Text Animations',
      'Captions & Subtitles Presets',
      'Social Media Fonts',
      'Color Presets & LUTs',
      'Vertical Video Overlays',
      'Motion Graphics',
      'Green Screen Assets',
      'Background Videos',
      'Intro & Outro Templates'
    ]
  },
  {
    slug: 'commercial',
    name: 'Commercial & Brand Advertising Editor',
    short_name: 'Commercial & Brand',
    icon: 'commercial',
    tagline: 'Ads that look like they cost more than they did.',
    description:
      'Commercial templates, product mockups, logo animations, luxury overlays and professional LUTs for brand work.',
    categories: [
      'Commercial Video Templates',
      'Product Advertising Templates',
      'Cinematic Transitions',
      'Professional Sound Effects',
      'Luxury Brand Overlays',
      'Product Mockups',
      'Logo Animations',
      'Corporate Motion Graphics',
      'Professional Color LUTs',
      'Typography Packs',
      'Light Leaks',
      'Smoke & Particles Effects',
      'Background Music Resources',
      'Professional Voice Over Resources',
      'Marketing Video Assets',
      '3D Elements',
      'Camera Effects',
      'Professional Titles',
      'After Effects Templates',
      'Premiere Pro Presets'
    ]
  },
  {
    slug: 'youtube',
    name: 'YouTube & Content Creator Editor',
    short_name: 'YouTube & Creators',
    icon: 'youtube',
    tagline: 'Intros, lower thirds, thumbnails and everything around them.',
    description:
      'Everything a YouTube editor reaches for: intros, subscribe animations, lower thirds, thumbnails, music and podcast assets.',
    categories: [
      'YouTube Intro & Outro Templates',
      'Subscribe Animations',
      'Like & Follow Animations',
      'Lower Thirds',
      'YouTube Transitions',
      'Thumbnail Templates',
      'Background Music',
      'Sound Effects',
      'Animated Titles',
      'Subtitles Presets',
      'Podcast Editing Assets',
      'Green Screen Effects',
      'Zoom & Camera Effects',
      'Reaction Video Assets',
      'Background Footage',
      'YouTube End Screens',
      'Channel Branding Kits',
      'Logo Animations',
      'Premiere Pro Templates',
      'After Effects Templates'
    ]
  },
  {
    slug: 'cinematic',
    name: 'Cinematic & Professional Editor',
    short_name: 'Cinematic',
    icon: 'cinematic',
    tagline: 'Grain, halation, anamorphic flares, and the grade to match.',
    description:
      'Film emulation, cinematic LUTs, VFX elements, camera FX and professional grading tools for narrative and commercial film work.',
    categories: [
      'Cinematic LUTs',
      'Film Grain Overlays',
      'Film Burns',
      'Anamorphic Lens Effects',
      'Camera Shake Presets',
      'Cinematic Transitions',
      'Light Leaks',
      'Professional Color Grading Presets',
      'Film Emulation Assets',
      'Camera Sound Effects',
      'Ambient Sound Packs',
      'Drone Footage Resources',
      'Cinematic Titles',
      'After Effects Presets',
      'Professional Motion Graphics',
      'VFX Elements',
      'Fog, Smoke & Fire Effects',
      'Cinematic Music',
      'Professional Film Templates'
    ]
  },
  {
    slug: 'ai',
    name: 'AI Video Editor Toolkit',
    short_name: 'AI Toolkit',
    icon: 'ai',
    tagline: 'The AI stack that actually earns a place in the timeline.',
    description:
      'AI generators, voice tools, upscalers, subtitlers and background removers, each with its official link and pricing model.',
    categories: [
      'AI Video Generators',
      'AI Video Enhancers',
      'AI Background Removers',
      'AI Voice Generators',
      'AI Voice Cloning Tools',
      'AI Audio Enhancement',
      'AI Subtitles Generators',
      'AI Video Translators',
      'AI Image Generators',
      'AI Thumbnail Generators',
      'AI Video Editing Tools',
      'AI Motion Graphics',
      'AI Script Writing',
      'AI Video Upscaling',
      'AI Noise Removal',
      'AI Character Animation',
      'AI Video Background Replacement'
    ]
  }
];

// The central asset library taxonomy from the brief
const LIBRARY = [
  'Transitions Packs',
  'Sound Effects Packs',
  'LUTs & Color Presets',
  'Premiere Pro Presets',
  'After Effects Presets',
  'CapCut Templates',
  'Motion Graphics',
  'Overlays',
  'Green Screen Assets',
  'Fonts Packs',
  'Background Music',
  'Stock Footage',
  'Video Intro & Outro',
  'Title Animations',
  'Subtitles Templates',
  'Film Effects',
  'VFX Assets',
  'Project Templates'
];

const SOFTWARE = [
  'Premiere Pro',
  'After Effects',
  'DaVinci Resolve',
  'Final Cut Pro',
  'CapCut',
  'Photoshop',
  'Illustrator',
  'Blender',
  'Cinema 4D',
  'Audition',
  'Logic Pro',
  'FL Studio',
  'Ableton Live',
  'Web browser',
  'No software needed'
];

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

// Bump when a category is added to a section, so existing databases get it on boot.
const TAXONOMY_VERSION = '5';

async function seedTaxonomy(db, opts = {}) {
  const now = new Date().toISOString();
  const sectionCount = (await db.get('SELECT COUNT(*) AS c FROM sections')).c;
  if (Number(sectionCount) === 0) {
    for (let si = 0; si < SECTIONS.length; si++) {
      const s = SECTIONS[si];
      const sectionId = await db.insert(
        'INSERT INTO sections (slug, name, short_name, tagline, description, icon, sort) VALUES (?,?,?,?,?,?,?)',
        s.slug, s.name, s.short_name, s.tagline, s.description, s.icon, si
      );
      for (let ci = 0; ci < s.categories.length; ci++) {
        const name = s.categories[ci];
        await db.run(
          'INSERT INTO categories (slug, name, section_id, kind, sort) VALUES (?,?,?,?,?)',
          slugify(name), name, sectionId, 'section', ci
        );
      }
    }
    for (let i = 0; i < LIBRARY.length; i++) {
      await db.run(
        'INSERT INTO categories (slug, name, section_id, kind, sort) VALUES (?,?,?,?,?)',
        slugify(LIBRARY[i]), LIBRARY[i], null, 'library', i
      );
    }
  }

  // Categories added to a section after a database was first created. Only runs when
  // the taxonomy version moves, so a cold start does not pay for five extra queries.
  if (opts.topUp !== false) {
  const knownSections = await db.all('SELECT id, slug FROM sections');
  const sectionIds = new Map(knownSections.map((row) => [row.slug, row.id]));
  for (const section of SECTIONS) {
    const sectionId = sectionIds.get(section.slug);
    if (!sectionId) continue;
    const existing = await db.all('SELECT name FROM categories WHERE section_id = ?', sectionId);
    const have = new Set(existing.map((row) => String(row.name).toLowerCase()));
    for (let ci = 0; ci < section.categories.length; ci++) {
      const name = section.categories[ci];
      if (have.has(name.toLowerCase())) continue;
      await db.run(
        'INSERT INTO categories (slug, name, section_id, kind, sort) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING',
        slugify(name), name, sectionId, 'section', ci
      );
    }
  }
  }

  const swCount = (await db.get('SELECT COUNT(*) AS c FROM software')).c;
  if (Number(swCount) === 0) {
    for (let i = 0; i < SOFTWARE.length; i++) {
      await db.run('INSERT INTO software (slug, name, sort) VALUES (?,?,?)', slugify(SOFTWARE[i]), SOFTWARE[i], i);
    }
  }

  const defaults = {
    site_name: 'EditVault',
    subscription_enabled: '0',
    subscription_price: '',
    subscription_currency: 'EGP',
    subscription_days: '30',
    site_tagline: 'Every tool, template and asset a video editor needs, sorted by the work you actually do.',
    contact_email: '',
    seeded_at: now
  };
  const entries = Object.entries(defaults);
  if (entries.length) {
    const placeholders = entries.map(() => '(?,?)').join(',');
    await db.run(
      `INSERT INTO settings (key, value) VALUES ${placeholders} ON CONFLICT DO NOTHING`,
      ...entries.flat()
    );
  }
}

module.exports = { SECTIONS, LIBRARY, SOFTWARE, slugify, seedTaxonomy, TAXONOMY_VERSION };
