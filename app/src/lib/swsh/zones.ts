/**
 * The whole-map view is Serebii's Galar overview (728x1420); the region outlines below are drawn over it.
 * The zoomed views (Wild Area, routes, Isle of Armor, Crown Tundra) use in-game map screenshots with one marker per zone (see ISLAND_MAPS).
 */
/** Outline of the whole Wild Area (north strip, Motostoke's east side, south block). */
export const WILD_AREA_PATH = 'M148 515H228V596H242V692L250 706V820H116V706L205 694V600H148Z';
/** Rough outline of the Crown Tundra, the landmass south of Postwick. */
export const TUNDRA_PATH = 'M70 1045H335V1235L345 1275L300 1285V1380L160 1388V1300L60 1290L50 1100Z';

import { marker as m, type MapSpec, type RegionView } from '#lib/locator/map';

/** Marker positions are the light-blue zone squares from the in-game map, in the pixels of the 800 px wide map images. */
export const ISLAND_MAPS: Record<'galar' | 'main' | 'ioa' | 'tct', RegionView> = {
  galar: {
    image: 'assets/maps/galar-mainland.jpg', w: 640, h: 1628, view: '95 815 420 540', u: 0.7,
    markers: [
      m('hammerlocke-hills', 'Hammerlocke Hills', 339, 853, true, 'start'), m('giant-s-cap', "Giant's Cap", 253, 863, true, 'end'),
      m('lake-of-outrage', 'Lake of Outrage', 278, 900, true, 'end'), m('dusty-bowl', 'Dusty Bowl', 320, 900),
      m('giant-s-mirror', "Giant's Mirror", 350, 900, true, 'start'), m('stony-wilderness', 'Stony Wilderness', 346, 933, true, 'start'),
      m('bridge-field', 'Bridge Field', 356, 1015, true, 'start'), m('motostoke-riverbank', 'Motostoke Riverbank', 372, 1100, true, 'start'),
      m('rolling-fields', 'Rolling Fields', 303, 1177), m('north-lake-miloch', 'North Lake Miloch', 376, 1166, true, 'start'),
      m('watchtower-ruins', 'Watchtower Ruins', 233, 1178, true, 'end'), m('west-lake-axewell', 'West Lake Axewell', 220, 1231, true, 'end'),
      m('axew-s-eye', "Axew's Eye", 275, 1236), m('south-lake-miloch', 'South Lake Miloch', 354, 1256, true, 'end'),
      m('giant-s-seat', "Giant's Seat", 389, 1269, true, 'start'), m('east-lake-axewell', 'East Lake Axewell', 256, 1296, true, 'end'),
      m('dappled-grove', 'Dappled Grove', 213, 1306, true, 'end')
    ]
  },
  main: {
    image: 'assets/maps/galar-mainland.jpg', w: 640, h: 1628, view: '0 490 640 1100', u: 1.2,
    markers: [
      m('route-1', 'Route 1', 325, 1541), m('route-2', 'Route 2', 380, 1447), m('route-3', 'Route 3', 180, 1071),
      m('route-4', 'Route 4', 108, 985), m('route-5', 'Route 5', 235, 943), m('route-6', 'Route 6', 183, 780),
      m('route-7', 'Route 7', 418, 790), m('route-8', 'Route 8', 440, 716), m('route-9', 'Route 9', 568, 650),
      m('route-10', 'Route 10', 315, 535)
    ]
  },
  ioa: {
    image: 'assets/maps/ioa.jpg', w: 800, h: 800, view: '70 130 610 520', u: 1,
    markers: [
      m('honeycalm-sea', 'Honeycalm Sea', 357, 178), m('honeycalm-island', 'Honeycalm Island', 281, 229),
      m('potbottom-desert', 'Potbottom Desert', 461, 229), m('insular-sea', 'Insular Sea', 176, 251),
      m('warm-up-tunnel', 'Warm-Up Tunnel', 426, 259, false), m('training-lowlands', 'Training Lowlands', 426, 316, true, 'end'),
      m('challenge-road', 'Challenge Road', 520, 317, true, 'start'), m('forest-of-focus', 'Forest of Focus', 342, 384),
      m('brawlers-cave', "Brawlers' Cave", 507, 391), m('challenge-beach', 'Challenge Beach', 281, 416),
      m('stepping-stone-sea', 'Stepping-Stone Sea', 143, 452), m('soothing-wetlands', 'Soothing Wetlands', 410, 452),
      m('courageous-cavern', 'Courageous Cavern', 342, 478), m('loop-lagoon', 'Loop Lagoon', 267, 529),
      m('fields-of-honor', 'Fields of Honor', 410, 548), m('workout-sea', 'Workout Sea', 507, 600)
    ]
  },
  tct: {
    image: 'assets/maps/tundra.jpg', w: 800, h: 831, view: '90 50 660 700', u: 1,
    markers: [
      m('crown-shrine', 'Crown Shrine', 396, 108, false), m('path-to-the-peak', 'Path to the Peak', 422, 143),
      m('tunnel-to-the-top', 'Tunnel to the Top', 449, 199, false), m('snowslide-slope', 'Snowslide Slope', 408, 299),
      m('slippery-slope', 'Slippery Slope', 228, 316), m('roaring-sea-caves', 'Roaring-Sea Caves', 536, 362, false),
      m('frigid-sea', 'Frigid Sea', 699, 341), m('frostpoint-field', 'Frostpoint Field', 259, 416),
      m('three-point-pass', 'Three-Point Pass', 643, 422), m('giant-s-bed', "Giant's Bed", 368, 458, true, 'end'),
      m('giant-s-foot', "Giant's Foot", 518, 472), m('old-cemetery', 'Old Cemetery', 368, 504, true, 'end'),
      m('lakeside-cave', 'Lakeside Cave', 507, 597, false), m('ballimere-lake', 'Ballimere Lake', 327, 690, true, 'end'),
      m('dyna-tree-hill', 'Dyna Tree Hill', 399, 690, true, 'start')
    ]
  }
};

/** The Sword/Shield map for the Locator: Serebii's overview with three region shapes, and an in-game screenshot with markers for each zoomed region. */
export const GALAR_MAP: MapSpec = {
  name: 'Galar map',
  overview: {
    image: 'assets/maps/galar.jpg', w: 728, h: 1420,
    shapes: [
      { id: 'galar', name: 'Wild Area', path: WILD_AREA_PATH, label: [183, 488] },
      { id: 'ioa', name: 'Isle of Armor', ellipse: [535, 510, 122, 122], label: [535, 378] },
      { id: 'tct', name: 'Crown Tundra', path: TUNDRA_PATH, label: [200, 1030] }
    ]
  },
  regions: ISLAND_MAPS,
  note: 'Each circle is a zone. Gray dots are places with no wild spawns listed.',
  notes: { main: 'Each circle is a route. Caves, towns and the other places in the list are not marked on the map.' }
};

/** The Wild Area markers (used by tests). */
export const WILD_ZONES = ISLAND_MAPS.galar.markers;
