// Geometry, physics and art direction for Aurora House (all positions in 1280x720 design space).

export const DESIGN = { width: 1280, height: 720 };

export const SHEET = {
  cx: 640,
  left: 430,
  right: 850,
  top: 92,
  bottom: 742,
  houseY: 278,
  backLineY: 140,
  teeLineY: 278,
  hogLineY: 516,
  releaseY: 642,
  hackY: 676,
  rings: { outer: 116, eight: 78, four: 40, button: 6 },
  stoneRadius: 16.5,
};

export const MATCH = {
  ends: 4,
  stonesPerTeam: 8,
  openingHammer: 'blue',
};

export const PHYSICS = {
  friction: 44,
  drag: 0.012,
  minSpeed: 88,
  maxSpeed: 282,
  chargeSeconds: 1.08,
  minPower: 0.08,
  curlAccel: 9.5,
  sweepFriction: 0.8,
  sweepCurl: 0.46,
  stopSpeed: 2.4,
  restitution: 0.93,
  tangentialKeep: 0.985,
  simDt: 1 / 90,
  maxSimSteps: 1400,
};

export const PALETTE = {
  night0: '#04101c',
  night1: '#081b2d',
  night2: '#0d2a40',
  panel: 'rgba(7, 22, 36, 0.84)',
  panelEdge: 'rgba(246, 205, 124, 0.32)',
  gold: '#f6cd7c',
  goldBright: '#ffe4a6',
  goldDeep: '#b98a3e',
  cream: '#f8f2e2',
  mist: '#a8c4d4',
  ice0: '#e9f9fb',
  ice1: '#cbe9f0',
  ice2: '#a9d5e2',
  auroraGreen: '#64f1c5',
  auroraBlue: '#58c9ff',
  auroraViolet: '#a28cff',
  red: '#f25c5c',
  redDeep: '#9d2235',
  redSoft: '#ffb3ae',
  blue: '#42b4ff',
  blueDeep: '#14528e',
  blueSoft: '#a8dcff',
};

export const TEAMS = {
  red: {
    key: 'red', label: 'RED', role: 'YOU', full: 'Red',
    main: PALETTE.red, deep: PALETTE.redDeep, soft: PALETTE.redSoft,
    rim: '#e84d57', handle: '#ffcf7d', handleShade: '#a95d2c',
  },
  blue: {
    key: 'blue', label: 'BLUE', role: 'RIVAL', full: 'Blue',
    main: PALETTE.blue, deep: PALETTE.blueDeep, soft: PALETTE.blueSoft,
    rim: '#2e9de8', handle: '#d7ecf8', handleShade: '#5b84a1',
  },
};

export const CLUBS = {
  kicker: 'MERIDIAN ICE PALACE · SHEET A',
  title: 'AURORA HOUSE',
  subtitle: 'THE LONG NIGHT BONSPIEL',
};
