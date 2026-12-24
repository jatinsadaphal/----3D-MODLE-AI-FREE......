// The motorcycles and the zones of the showroom. Figures come from Royal Enfield's own model pages and specification sheets
// (read in December 2026); anything not found there is left out rather than guessed. No prices.
export const FLOOR = 2.262; // the hall's floor above the street
export const HALL = { x0: -13.4, x1: 5.7, z0: -21, z1: 1.2, h: 5.68 }; // unit G-01

export const MODELS = {
  classic: {
    name: 'Classic 350',
    line: 'The post-war look: teardrop tank, single saddle, peaked headlamp.',
    specs: [
      ['Engine', '349 cc single cylinder, air-oil cooled'],
      ['Power', '20.2 bhp at 6,100 rpm'],
      ['Torque', '27 Nm at 4,000 rpm'],
      ['Gearbox', '5-speed'],
      ['Kerb weight', '195 kg'],
      ['Fuel tank', '13 litres'],
      ['Seat height', '805 mm'],
    ],
  },
  bullet: {
    name: 'Bullet 350',
    line: 'Black, gold lines by hand, and one long bench seat.',
    specs: [
      ['Engine', '349 cc single cylinder, fuel injected'],
      ['Power', '20.2 bhp at 6,100 rpm'],
      ['Torque', '27 Nm at 4,000 rpm'],
      ['Kerb weight', '195 kg'],
      ['Fuel tank', '13 litres'],
    ],
  },
  hunter: {
    name: 'Hunter 350',
    line: 'Short, low and quick to turn, on 17-inch alloy wheels.',
    specs: [
      ['Engine', '349 cc single cylinder, air-oil cooled'],
      ['Power', '20.2 bhp at 6,100 rpm'],
      ['Torque', '27 Nm at 4,000 rpm'],
      ['Gearbox', '5-speed'],
      ['Kerb weight', '181 kg'],
      ['Fuel tank', '13 litres'],
      ['Seat height', '790 mm'],
    ],
  },
  himalayan: {
    name: 'Himalayan 450',
    line: 'Tall and long-legged, with a 21-inch front wheel for broken roads.',
    specs: [
      ['Engine', '452 cc single cylinder, liquid cooled'],
      ['Power', '40.02 PS at 8,000 rpm'],
      ['Torque', '40 Nm at 5,500 rpm'],
      ['Gearbox', '6-speed'],
      ['Kerb weight', '196 kg'],
      ['Fuel tank', '17 litres'],
      ['Seat height', '825 mm'],
    ],
  },
  interceptor: {
    name: 'Interceptor 650',
    line: 'The sixties roadster: wide bars, quilted seat, two long silencers.',
    specs: [
      ['Engine', '648 cc parallel twin'],
      ['Power', '47 hp at 7,150 rpm'],
      ['Torque', '52 Nm at 5,250 rpm'],
      ['Kerb weight', '218 kg'],
      ['Fuel tank', '13.7 litres'],
    ],
  },
  gt: {
    name: 'Continental GT 650',
    line: 'The cafe racer: clip-on bars, sculpted tank, humped single seat.',
    specs: [
      ['Engine', '648 cc parallel twin'],
      ['Power', '47.4 PS at 7,150 rpm'],
      ['Torque', '52.3 Nm at 5,150 rpm'],
      ['Gearbox', '6-speed'],
      ['Kerb weight', '214 kg'],
      ['Fuel tank', '12.5 litres'],
      ['Seat height', '804 mm'],
    ],
  },
  meteor: {
    name: 'Super Meteor 650',
    line: 'The cruiser: low seat, forward pegs, chrome from end to end.',
    specs: [
      ['Engine', '648 cc parallel twin, air-oil cooled'],
      ['Power', '47 PS at 7,250 rpm'],
      ['Torque', '52.3 Nm at 5,650 rpm'],
      ['Kerb weight', '241 kg'],
      ['Fuel tank', '15.7 litres'],
      ['Seat height', '740 mm'],
    ],
  },
};

// the order of the previous and next buttons: a walk through the hall from the door
export const ROUTE = ['hero', 'w0', 'i1', 'w1', 'w2', 'w3', 'w4', 'w5', 'i2', 'delivery'];

// where the buttons take you: standing at x, z and looking at x, height, z
export const ZONES = {
  main: [1.7, -0.9, -4.4, 1.35, -14],
  display: [0.4, -3.4, 2.6, 0.95, -11],
  reception: [-1.1, -13.9, -4.0, 1.75, -20.4],
  lounge: [-7.3, -5.4, -12.6, 1.05, -2.6],
  gear: [-9.4, -6.4, -13.2, 1.45, -11.2],
  consult: [0.2, -15.6, 3.0, 1.15, -20],
  delivery: [-7.3, -13.2, -11, 1.1, -17.4],
};
