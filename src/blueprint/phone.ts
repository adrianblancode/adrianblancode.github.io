import { Group, MeshStandardMaterial, Path, Texture } from 'three'
import { Layer } from './geometry'
import { circle, face, finishes, outline, part, point, rounded, underside, width } from './textures'

const finish = (color: number, metalness: number, roughness: number) =>
  new MeshStandardMaterial({ color, metalness, roughness })

// +Z points out of the open back. Each layer has its own travel, while
// the outlines stay registered to the same image throughout assembly.
export function makePhone(maps: Texture[]) {
  const film = finishes(maps)
  const metal = finish(0x9ca1a7, .84, .32)
  const chrome = finish(0xd7d9de, .95, .18)
  const titanium = finish(0x71777d, .85, .3)
  const gold = finish(0xe3aa5b, .75, .32)
  const graphite = finish(0x34363a, .6, .39)
  const black = finish(0x0b0c0f, .52, .28)
  const phone = new Group()
  const display = new Layer(), chassis = new Layer(), board = new Layer(), port = new Layer()
  const battery = new Layer(), coil = new Layer(), cameras = new Layer(), audio = new Layer()
  const lenses = [new Layer(), new Layer(), new Layer()]
  const layers = [display, chassis, board, battery, port, coil, cameras, audio, ...lenses]
  const quarter = Math.PI / 2

  function contacts(layer: Layer, u: number, v: number, count: number, z: number) {
    const center = point(u, v, z)
    layer.slab(black, center.x, center.y, z, count * .5 + .52, 1.53, .24, .24)
    for (let i = 0; i < count; i++) {
      layer.slab(gold, center.x + (i - (count - 1) / 2) * .5, center.y, z + .147, .26, 1.12, .09, .07)
    }
  }

  // Bonded glass and OLED on the front, graphite shield facing the battery.
  display.slab(titanium, 0, 0, -3.55, width - .17, 149.8, .97, 9.7, .33)
  display.slab(black, 0, 0, -4.11, width - .98, 149, .62, 9.42, .27)
  display.slab(titanium, 0, 0, -3.09, 69, 147, .18, 8.6)
  face(display, rounded(38, 35, 848, 1741, 103), film.screen, -2.975, [36, 27, 852, 1748])
  display.disc(black, 0, 71.2, -2.92, 1.65, .07)
  display.ring(titanium, 0, 71.2, -2.89, 1.75, .085)
  part(display, rounded(62, 1227, 101, 1314, 5), film.screen, graphite, -2.72, .24)
  part(display, rounded(62, 1435, 133, 1488, 6), film.screen, graphite, -2.72, .24)
  const glass = finish(0x06080c, .58, .12)
  // A softbox passing across the unpowered glass when the display is loose.
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = reflect(-normalize(vViewPosition), normal);
      float panel = ray.x - .42*ray.y;
      float sheen = smoothstep(-.86,-.28,panel) * (1.-smoothstep(-.28,-.24,panel));
      outgoingLight += vec3(.034,.04,.05)*sheen;
      #include <opaque_fragment>
    `)
  }
  display.slab(glass, 0, 0, -4.43, 68.5, 146.5, .05, 8.5, .01, Math.PI)
  const selfie = new Layer()
  selfie.disc(black, 0, 68.2, -4.48, 1.85, .05)
  selfie.disc(graphite, 0, 68.2, -4.52, .71, .05)
  selfie.finish()
  display.add(selfie)
  display.slab(titanium, 0, 74, -4.42, 13, .43, .06, .2)

  chassis.frame(metal, .17, width, 150, 6.46, 9.8, 1.28)
  // Graphite display bed, exposed when looking between the glass and rails.
  underside(chassis, rounded(40, 37, 846, 1739, 107), film.structure, -3.06,
    [61, 43, 594, 1183])
  chassis.slab(titanium, 0, 0, -2.25, 70, 148, 1.38, 9.2)
  // Only the lip carries the perimeter hardware. Crop the liner to the
  // inner cavity and give the rail a solid sidewall down to the floor.
  face(chassis, rounded(77, 56, 814, 1713, 74), film.structure, -1.54, [86, 45, 569, 1167])
  // Keep the bevel of the inner liner inside the 9.8 mm outer radius.
  // A tighter corner breaks through the metal halfway around the bend.
  const rails = rounded(31, 28, 855, 1748, 113)
  // Wind the hole opposite the outer contour so the extruded normals
  // point into the cavity and the wall stays visible from either side.
  const cavity = rounded(79, 58, 812, 1711, 72)
  rails.holes.push(new Path(cavity.getPoints(16).reverse()))
  part(chassis, rails, film.structure, graphite, 3.408, 4.96, [44, 17, 613, 1204])
  // The battery bonds to graphite film. Only the foil patch and flex
  // sockets stand proud of the lining, by fractions of a millimetre.
  part(chassis, rounded(305, 1000, 618, 1207, 12), film.steelLiner, graphite, -1.39, .14, [224, 680, 441, 822])
  part(chassis, rounded(511, 359, 671, 419, 6), film.structure, graphite, -.95, .6, [376, 242, 486, 282])
  part(chassis, rounded(151, 1602, 307, 1656, 6), film.structure, graphite, -.95, .6, [126, 1106, 233, 1141])
  for (const sign of [-1, 1]) {
    for (const y of [-62.6, 62.3]) chassis.slab(graphite, sign * width / 2, y, .12, 5.7, 1.08, .05, .18, .01, quarter)
    for (let i = 0; i < 6; i++) {
      chassis.slab(black, sign * (12 + i * 2.7), -75, .1, 1.57, 1.96, .15, .77, .05, 0, quarter)
    }
  }
  const powerKey = new Layer()
  for (const [y, h] of [[37.4, 20.25], [11.93, 11.15]]) {
    chassis.slab(graphite, -36, y, 0, 3.28, h + .72, .6, 1.6, .14, quarter)
    const key = y < 20 ? powerKey : chassis
    key.slab(metal, -36.58, y, 0, 2.7, h, 1.3, 1.34, .33, quarter)
  }
  powerKey.finish()
  chassis.add(powerKey)
  chassis.slab(black, 0, -74.98, 0, 11, 3.7, .25, 1.8, .1, 0, quarter)
  chassis.slab(titanium, 0, -75.11, 0, 7, .7, .17, .32, .06, 0, quarter)

  // The motherboard edge steps around the camera carrier, flash and screws.
  const pcb = outline(
    259, 70, 281, 62, 380, 62, 389, 77, 389, 176, 401, 187, 498, 187, 515, 201,
    515, 251, 529, 260, 701, 260, 712, 273, 712, 291, 725, 297, 744, 297,
    748, 353, 761, 374, 761, 605, 748, 619, 591, 625, 578, 613, 573, 596,
    555, 589, 538, 594, 528, 605, 524, 626, 317, 626, 304, 607, 303, 581,
    289, 566, 289, 524, 300, 507, 300, 458, 290, 448, 290, 364, 299, 350,
    316, 349, 331, 338, 334, 309, 320, 291, 289, 287, 285, 254, 270, 239,
  )
  part(board, pcb, film.board, graphite, 1.37, 1.05)
  underside(board, pcb, film.board, .32, [341, 597, 745, 270])
  underside(board, rounded(327, 323, 587, 545, 14), film.steelLiner, .29, [235, 687, 431, 813])
  underside(board, rounded(605, 359, 736, 548, 8), film.steel, .29, [563, 1519, 698, 1666])
  for (const [left, top, right, bottom] of [
    [413, 334, 463, 399], [467, 339, 547, 418], [635, 305, 695, 354],
    [390, 488, 455, 557], [390, 577, 442, 617], [415, 438, 451, 470],
  ]) part(board, rounded(left, top, right, bottom, 3), film.board, black, 2.11, .72)
  part(board, rounded(625, 389, 673, 420, 3), film.steel, titanium, 2.07, .68)
  part(board, rounded(662, 474, 704, 525, 4), film.steel, titanium, 2.15, .76)
  part(board, circle(345, 270, 30), film.steel, titanium, 2.64, 1.55)
  const bus = rounded(118, 650, 783, 687, 9)
  part(board, bus, film.board, graphite, 1.88, .66)
  underside(board, bus, film.screen, 1.22, [53, 1237, 629, 1306])
  contacts(board, 465, 234, 11, 1.59)
  contacts(board, 540, 667, 12, 1.99)
  const receiver = outline(391, 51, 524, 51, 547, 73, 713, 73, 742, 101, 742, 217,
    723, 242, 538, 242, 517, 221, 517, 176, 392, 176)
  part(audio, receiver, film.board, graphite, .69, .8)
  underside(audio, receiver, film.structure, -.11, [276, 37, 572, 202])
  part(audio, rounded(529, 106, 731, 236, 19), film.steel, titanium, 2.41, 1.76)
  part(audio, rounded(401, 55, 489, 161, 11), film.steel, titanium, 2.33, 1.56)

  const sensors = [
    [87, 88, 267, 266, 690, 73, 804, 178],
    [83, 272, 274, 458, 682, 185, 808, 312],
    [87, 465, 269, 634, 685, 321, 801, 432],
  ]
  const carrier = point(178, 361, 0)
  cameras.slab(titanium, carrier.x, carrier.y, -.54, 16, 47.15, .78, 1.74, .11)
  underside(cameras, rounded(89, 93, 267, 629, 18), film.board, -.93, [554, 275, 742, 603])
  lenses.forEach((unit, i) => {
    const [l, t, r, b, sl, st, sr, sb] = sensors[i]
    part(cameras, rounded(l, t, r, b, 15), film.structure, titanium, 2.31, 2.48, [sl, st, sr, sb])
    const cy = [177, 365, 554][i]
    const c = point(178, cy, 0)
    // Shield cans, flex terminals and the coated rear element of each lens.
    cameras.slab(graphite, c.x, c.y, -1.02, 13.9, 12.6, .14, 1.3, .04)
    underside(cameras, rounded(104, cy - 69, 252, cy + 69, 12), film.screen, -1.09,
      [558, 206, 780, 375])
    underside(cameras, rounded(127, cy + 43, 231, cy + 69, 3), film.structure, -1.11,
      [375, 241, 485, 282])
    cameras.ring(graphite, c.x, c.y, 2.37, 7.24, .16)
    cameras.ring(chrome, c.x, c.y, 2.4, 7.45, .083)
    unit.disc(graphite, c.x, c.y, 3.04, 7.61, 1.43)
    underside(unit, circle(178, cy, 86), film.structure, 2.325, [sl + 9, st + 6, sr - 9, sb - 7])
    underside(unit, circle(178, cy, 67), film.optics, 2.30, [100, 99, 256, 255])
    unit.ring(titanium, c.x, c.y, 2.27, 5.84, .17)
    unit.ring(black, c.x, c.y, 2.26, 4.93, .12)
    unit.ring(chrome, c.x, c.y, 3.07, 7.54, .12)
    unit.disc(black, c.x, c.y, 4.59, 7.57, 1.72)
    unit.ring(titanium, c.x, c.y, 4.55, 7.5, .14)
    unit.ring(chrome, c.x, c.y, 5.37, 7.43, .18)
    face(unit, circle(178, cy, 85), film.optics, 5.48)
  })

  const cell = rounded(100, 692, 801, 1444, 25)
  part(battery, cell, film.power, graphite, 2.03, 3.28, [107, 117, 1173, 1264])
  underside(battery, cell, film.power, -1.25, [108, 120, 995, 1263])
  // Two strips of removable adhesive on the underside of the pouch.
  for (const x of [198, 542]) {
    underside(battery, rounded(x, 731, x + 120, 1419, 10), film.structure, -1.28, [113, 314, 207, 934])
    underside(battery, rounded(x + 21, 1385, x + 99, 1432, 6), film.structure, -1.30, [458, 1094, 524, 1137])
  }
  // Only the winding annulus comes from the original teardown. The centre
  // is the same flat graphite as the backing sheet, with no central stud.
  const ferrite = rounded(215, 698, 673, 1196, 40)
  part(coil, ferrite, film.power, black, 2.25, .16, [324, 348, 776, 847])
  underside(coil, ferrite, film.screen, 2.09, [140, 337, 597, 835])
  underside(coil, circle(444, 924, 238), film.power, 2.07, [312, 219, 875, 782])
  underside(coil, rounded(341, 1143, 477, 1192, 5), film.screen, 2.05, [469, 1432, 634, 1491])
  const pad = point(444, 924, 0)
  coil.disc(graphite, pad.x, pad.y, 2.18, 21, .16)
  face(coil, circle(444, 924, 240), film.power, 2.28, [328, 312, 803, 787])
  const winding = circle(444, 924, 234)
  winding.holes.push(circle(444, 924, 88))
  part(coil, winding, film.copper, graphite, 2.48, .18)

  // A continuous daughterboard connects the USB socket and speaker to
  // the shield. Trace around the mounting holes and the port cutout.
  const daughterboard = outline(
    105, 1471, 356, 1471, 370, 1500, 410, 1500, 424, 1467, 717, 1467,
    735, 1504, 789, 1504, 812, 1532, 812, 1599, 775, 1612, 775, 1646,
    742, 1646, 742, 1675, 696, 1675, 682, 1705, 509, 1705, 509, 1681,
    376, 1681, 361, 1669, 333, 1669, 325, 1691, 139, 1691, 114, 1670,
    114, 1615, 96, 1605, 96, 1551, 105, 1540,
  )
  part(port, daughterboard, film.board, graphite, .32, .91)
  underside(port, daughterboard, film.board, -.59, [296, 306, 745, 559])
  underside(port, rounded(145, 1505, 328, 1662, 12), film.steel, -.62, [562, 1518, 698, 1666])
  underside(port, rounded(383, 1550, 504, 1675, 7), film.steel, -.62, [389, 1621, 502, 1705])
  part(port, rounded(110, 1473, 351, 1559, 10), film.steel, graphite, 2.16, 1.84)
  part(port, rounded(154, 1581, 310, 1689, 12), film.steel, graphite, 2.04, 1.64)
  part(port, rounded(385, 1618, 502, 1705, 7), film.steel, metal, 2.13, 1.84)
  contacts(port, 444, 1699, 12, 2.17)
  part(port, outline(
    390, 1517, 420, 1515, 431, 1468, 719, 1468, 728, 1491, 745, 1503, 788, 1504,
    813, 1532, 813, 1600, 780, 1614, 777, 1651, 743, 1656, 740, 1681, 690, 1681,
    675, 1705, 562, 1705, 562, 1583, 539, 1575, 525, 1555, 510, 1557, 508, 1586, 388, 1586,
  ), film.board, graphite, 1.52, 1.19)
  part(port, rounded(563, 1519, 698, 1666, 12), film.steel, titanium, 2.32, .78)

  for (const layer of layers) {
    // Keep the photographed shading on the liner and battery. The loose
    // coil's backing would otherwise project a dark rectangle across both.
    layer.finish({ receiveShadow: layer !== chassis && layer !== battery })
    phone.add(layer)
  }
  return { phone, display, powerKey, board, battery, port, coil, lenses, cameras, audio }
}
