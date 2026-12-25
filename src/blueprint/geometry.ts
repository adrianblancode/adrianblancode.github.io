import {
  BufferGeometry, CylinderGeometry, Float32BufferAttribute,
  Group, Material, Mesh, TorusGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A machined plate with independent corner and edge radii. Each rounded
// rectangle is a cross section, from the underside up to the face.
function plate(w: number, h: number, depth: number, radius: number, bevel: number, rim = 0) {
  const pos: number[] = [], normals: number[] = [], uv: number[] = [], indices: number[] = []
  const segments = Math.min(16, Math.ceil(radius * 1.8) + 1)
  const count = 4 * (segments + 1)
  const b = Math.min(bevel, radius * .95, depth * .49)
  const steps = b > .16 ? 4 : 1
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps - (sign === -1 ? 1 : 0)) * Math.PI / 2
      const r = radius - b + b * Math.cos(angle)
      const z = sign * (depth / 2 - b) + b * Math.sin(angle)
      const start = pos.length / 3
      for (let k = 0; k < 4; k++) {
        const cx = (w / 2 - radius) * (k === 0 || k === 3 ? 1 : -1)
        const cy = (h / 2 - radius) * (k < 2 ? 1 : -1)
        for (let j = 0; j <= segments; j++) {
          const a = (k + j / segments) * Math.PI / 2
          const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a)
          pos.push(x, y, z)
          normals.push(Math.cos(a) * Math.cos(angle), Math.sin(a) * Math.cos(angle), Math.sin(angle))
          uv.push(x / w + .5, y / h + .5)
        }
      }
      if (start) {
        for (let j = 0; j < count; j++) {
          const p = start + j, q = start + (j + 1) % count
          indices.push(p - count, q - count, p, q - count, q, p)
        }
      }
    }
  }
  const last = pos.length / 3 - count
  if (rim) {
    for (let i = 0; i < count; i++) {
      const x = pos[i * 3] * (1 - 2 * rim / w), y = pos[i * 3 + 1] * (1 - 2 * rim / h)
      const p = i + count + last, q = (i + 1) % count + count + last
      pos.push(x, y, depth / 2)
      normals.push(0, 0, 1)
      uv.push(x / w + .5, y / h + .5)
      indices.push(p - count, q - count, p, q - count, q, p)
    }
    for (let i = 0; i < count; i++) {
      const p = i + 2 * count + last, q = (i + 1) % count + 2 * count + last
      pos.push(pos[(p - count) * 3], pos[(p - count) * 3 + 1], -depth / 2)
      normals.push(0, 0, 1)
      uv.push(0, 0)
      indices.push(p - count, q - count, p, q - count, q, p)
    }
  }
  for (let i = 1; i < count - 1; i++) {
    indices.push(0, i + 1, i)
    if (!rim) indices.push(last, last + i, last + i + 1)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  return geo
}

// Each assembly layer moves rigidly. Batch the small components by finish
// within that layer so groups of screws, pins and chips cost one draw each.
export class Layer extends Group {
  private batches = new Map<Material, BufferGeometry[]>()

  part(material: Material, shape: BufferGeometry, x: number, y: number, z: number) {
    if (!this.batches.has(material)) this.batches.set(material, [])
    this.batches.get(material)!.push(shape.translate(x, y, z))
  }

  slab(material: Material, x: number, y: number, z: number, w: number, h: number,
       depth: number, radius = .3, bevel = .08, rotateY = 0, rotateX = 0) {
    this.part(material, plate(w, h, depth, radius, bevel).rotateY(rotateY).rotateX(rotateX), x, y, z)
  }

  frame(material: Material, z: number, w: number, h: number, depth: number, radius: number, rim: number) {
    this.part(material, plate(w, h, depth, radius, .54, rim), 0, 0, z)
  }

  disc(material: Material, x: number, y: number, z: number, r: number, depth: number) {
    this.part(material, new CylinderGeometry(r, r, depth, r < 2 ? 16 : 80).rotateX(Math.PI / 2), x, y, z)
  }

  ring(material: Material, x: number, y: number, z: number, r: number, thickness: number) {
    this.part(material, new TorusGeometry(r, thickness, 8, r < 2 ? 16 : 80), x, y, z)
  }

  finish({ receiveShadow = true } = {}) {
    this.batches.forEach((geometries, material) => {
      // Extruded outlines have separate vertices for the sidewall normals.
      // Match their format when combining them with indexed shapes.
      const compatible = geometries.every(g => g.index) ? geometries :
        geometries.map(g => g.index ? g.toNonIndexed() : g)
      const geometry = compatible.length === 1 ? compatible[0] : mergeGeometries(compatible)
      const mesh = new Mesh(geometry, material)
      mesh.castShadow = !('map' in material && material.map)
      mesh.receiveShadow = receiveShadow
      this.add(mesh)
    })
    this.batches.clear()
  }
}
