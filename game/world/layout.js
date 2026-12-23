// Where everything on Cuddle Island is. x runs east, z runs south, 1 unit is about 1 metre.
export const SIZE = 264, GRID = 264; // terrain square and cells per side
export const ZONES = {
  green: { id: 'green', name: 'Clubhouse Green', x: 0, z: 2, r: 30 },
  woods: { id: 'woods', name: 'Whisper Woods', x: -64, z: -2, r: 38 },
  beach: { id: 'beach', name: 'Shell Beach', x: 2, z: 74, r: 42 },
  canyon: { id: 'canyon', name: 'Sunset Canyon', x: 72, z: 2, r: 40 },
  peak: { id: 'peak', name: 'Snowcap Peak', x: 0, z: -76, r: 46 },
};
// Ground paths: [x, z, height or null to follow the ground], half width
export const PATHS = [
  { w: 1.9, p: [[0, 6], [0, 24], [-3, 38], [0, 52], [2, 62]] },                        // green to beach
  { w: 1.8, p: [[-4, 6], [-18, 7], [-32, 3], [-46, 4], [-60, -2], [-74, -8]] },         // green to woods
  { w: 1.8, p: [[-60, -2], [-64, 14], [-58, 28], [-44, 38], [-26, 44], [-4, 42]] },     // woods to beach loop
  { w: 1.8, p: [[4, 6], [16, 5], [24.5, 4.6]] },                                            // green to the canyon bridge
  { w: 1.9, p: [[39.5, 4.6], [50, 4], [60, 8], [72, 12]] },                                 // canyon
  { w: 1.6, p: [[-3, 1], [-9, -12], [-10, -22]] },                                      // up to the lighthouse
];
// The hiking trail up the peak and the sled run down it, with real heights.
export const TRAIL = { w: 2.6, p: [[-13, -36, 5], [-29, -46, 6.4], [-36, -60, 8.8], [-35, -76, 11.4], [-28, -91, 14.4], [-14, -101, 17.4], [-9, -98, 18.4], [-14, -91, 20.6], [-20, -82, 23], [-16, -71, 26], [-8, -66, 29.4], [0, -68, 32], [0, -76, 33.5]] };
export const SLED = { w: 4.2, p: [[7, -80, 32], [12, -86, 28.6], [12, -93, 25], [17, -98.5, 21.6], [25, -98, 18.6], [32, -92, 16.2], [36, -82, 14.4], [36, -71, 12.9], [32, -60, 11.6], [24.5, -52, 10.3], [14, -47.5, 9.1], [5, -42, 8], [3, -33.5, 6.9], [8, -25.5, 5.8], [15.5, -18, 4.6], [18.5, -8, 3.3]] };
export const RIVER = { w: 5.4, p: [[44, -60], [38, -44], [33, -28], [31, -10], [32, 6], [33, 22], [28, 40], [30, 56], [36, 76], [40, 96]] };
export const MESAS = [ // x, z, radius, height
  [58, -16, 8, 7.5], [70, -22, 9, 11.5], [83, -14, 8, 15.5], [88, 2, 7.5, 19], [80, 18, 9, 9], [66, 26, 7, 6.5], [94, 20, 6, 13], [60, 14, 0, 0],
];
export const PLACES = {
  clubhouse: [0, -7], lighthouse: [-12, -30], mailbox: [6.5, -3.2], shop: [13.5, 10.5], garden: [-14.5, 13.5], easel: [9.5, -9.5], board: [-6.5, -2.6], fountain: [0, 13],
  playground: [15, 22], goal: [-20, 24], bridge: [32, 4.6], bridgeWest: [24.5, 4.6], bridgeEast: [39.5, 4.6], mushrooms: [-72, 14], treehouse: [-78, -14], bakery: [-14, -3],
  pier: [-10, 82], stage: [18, 70], sledTop: [6, -79], sledEnd: [18, -8], summit: [0, -76], cactus: [66, 6], oasis: [74, 6], arch: [96, -2],
  hideWoods: [-54, 14], raceBeach: [-24, 66], stones: [-46, -22], bubbles: [-3, 70], spawn: [0, 3.5],
};
export const ISLETS = [[-30, 104, 6.5, 1.8], [2, 112, 7, 2.2], [26, 108, 5.5, 1.6], [-50, 92, 5, 1.6]];
export const POND = [-60, 34, 7]; // x, z, radius
