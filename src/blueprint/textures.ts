import {
  ExtrudeGeometry, LinearFilter, Material, MeshStandardMaterial, Shape,
  ShapeGeometry, SRGBColorSpace, Texture, Vector3,
} from 'three'
import type { Layer } from './geometry'

// Model coordinates are in mm. Trace the teardown at its native resolution
// with the same origin and scale as the device in the 2048px radiograph.
const scale = 150 / 1726
const x = (px: number) => (px - 443) * scale
const y = (py: number) => (888 - py) * scale
export const point = (px: number, py: number, z: number) => new Vector3(x(px), y(py), z)
export const width = 830 * scale

export function createTextures(images: HTMLImageElement[]) {
  const [glyph, ...maps] = images.map(image => {
    const texture = new Texture(image)
    texture.needsUpdate = true
    return texture
  })
  for (const map of maps) {
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
  }
  // The field holds distances and directions in screen coordinates.
  glyph.flipY = false
  glyph.generateMipmaps = false
  glyph.minFilter = LinearFilter
  return [glyph, ...maps]
}

export function rounded(left: number, top: number, right: number, bottom: number, radius: number) {
  const l = x(left), t = y(top), r = x(right), b = y(bottom), a = radius * scale
  const path = new Shape()
  path.moveTo(l + a, t)
  path.lineTo(r - a, t)
  path.absarc(r - a, t - a, a, Math.PI / 2, 0, true)
  path.lineTo(r, b + a)
  path.absarc(r - a, b + a, a, 0, -Math.PI / 2, true)
  path.lineTo(l + a, b)
  path.absarc(l + a, b + a, a, -Math.PI / 2, -Math.PI, true)
  path.lineTo(l, t - a)
  path.absarc(l + a, t - a, a, Math.PI, Math.PI / 2, true)
  return path
}

export function circle(cx: number, cy: number, radius: number) {
  const path = new Shape()
  path.absarc(x(cx), y(cy), radius * scale, 0, 2 * Math.PI)
  return path
}

export function outline(...coordinates: number[]) {
  const path = new Shape()
  path.moveTo(x(coordinates[0]), y(coordinates[1]))
  for (let i = 2; i < coordinates.length; i += 2) path.lineTo(x(coordinates[i]), y(coordinates[i + 1]))
  path.closePath()
  return path
}

type Bounds = [left: number, top: number, right: number, bottom: number]

// Each part gets a fully extruded body and a texture-mapped top. By default
// its UVs point to the matching pixels in the assembled teardown. The hidden
// surfaces use crops from the two views of the stripped chassis instead.
export function face(group: Layer, shape: Shape, material: MeshStandardMaterial,
                     z: number, crop?: Bounds, reverse = false) {
  const geo = new ShapeGeometry(shape, 16)
  if (reverse) {
    geo.index!.array.reverse()
    geo.computeVertexNormals()
  }
  const { position, uv } = geo.attributes
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox!
  const { width, height } = material.map!.image as HTMLImageElement
  // The lens and winding reflections need coordinates relative to each
  // disk, independent of the part's crop in the teardown photograph.
  const disk = material.userData.radial ? uv.clone() : undefined
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i), v = position.getY(i)
    disk?.setXY(i, 2 * (u - min.x) / (max.x - min.x) - 1, 2 * (v - min.y) / (max.y - min.y) - 1)
    let px = 443 + u / scale, py = 888 - v / scale
    if (crop) {
      const [l, t, r, b] = crop
      px = l + (r - l) * (u - min.x) / (max.x - min.x)
      py = b + (t - b) * (v - min.y) / (max.y - min.y)
    }
    uv.setXY(i, px / width, 1 - py / height)
  }
  if (disk) geo.setAttribute('disk', disk)
  group.part(material, geo, 0, 0, z)
}

// Put a separate finish on the underside, leaving the bevel and sidewalls
// intact. Specify crops in viewing order so markings read from the back.
export function underside(group: Layer, shape: Shape, material: MeshStandardMaterial,
                          z: number, [l, t, r, b]: Bounds) {
  face(group, shape, material, z - .012, [r, t, l, b], true)
}

export function part(group: Layer, shape: Shape, material: MeshStandardMaterial, edge: Material, z: number, depth: number, crop?: Bounds) {
  const bevel = Math.min(.09, depth * .18)
  const geo = new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8,
  })
  group.part(edge, geo, 0, 0, z - depth + bevel)
  face(group, shape, material, z + .012, crop)
}

// The windings catch a strip light along the radii perpendicular to
// the wire. The reflection turns with the viewer's angle to the coil.
const copper = `
  vec2 radial = normalize(vDisk.xy);
  vec2 halfDir = normalize(vDisk.zw + vec2(-.87,.61));
  float lobe = abs(dot(radial, halfDir));
  vec3 glint = vec3(1.,.51,.21) * (.15*pow(lobe,12.) + .35*pow(lobe,90.));
  outgoingLight += glint * sqrt(diffuseColor.r);
`

// A broad softbox on the cover and a smaller blue reflection from
// the coated element underneath move at different rates.
const optics = `
  vec2 p = vDisk.xy;
  vec2 view = vDisk.zw;
  float strip = p.y - .38*p.x - .27 - .5*view.x + .55*view.y;
  float sheen = exp(-18.*strip*strip) * smoothstep(.08,.84,length(p));
  vec2 glint = p - vec2(.1,.18) + .27*view;
  outgoingLight += vec3(.036,.045,.059)*sheen;
  outgoingLight += vec3(.095,.16,.31)*exp(-195.*dot(glint,glint));
`

// Retain detail in shadow without flattening the separation between layers.
export function finishes([photo, hidden, power, screen]: Texture[]) {
  function surface(map: Texture, roughness: number, metalness: number, reflection = '') {
    const material = new MeshStandardMaterial({
      map, color: 0xd4d4d4, metalness, roughness, envMapIntensity: .21,
      emissiveMap: map, emissive: 0x767676, toneMapped: false,
    })
    material.userData.radial = !!reflection
    material.customProgramCacheKey = () => reflection
    material.onBeforeCompile = shader => {
      if (reflection) {
        shader.vertexShader = 'attribute vec2 disk; varying vec4 vDisk;\n' + shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec3 localView = normalize(-mvPosition.xyz) * mat3(modelViewMatrix);
          vDisk = vec4(disk, localView.xy);`,
        )
        shader.fragmentShader = 'varying vec4 vDisk;\n' + shader.fragmentShader
      }
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `outgoingLight -= .8 * totalSpecular;
        ${reflection}
        #include <opaque_fragment>`,
      )
    }
    return material
  }
  return {
    screen: surface(screen, .55, .19),
    structure: surface(hidden, .46, .22),
    steelLiner: surface(hidden, .37, .42),
    board: surface(photo, .49, .19),
    steel: surface(photo, .39, .33),
    power: surface(power, .55, .14),
    copper: surface(photo, .28, .23, copper),
    optics: surface(photo, .14, .68, optics),
  }
}
