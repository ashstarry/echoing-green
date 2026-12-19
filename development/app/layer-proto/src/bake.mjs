// Bake camera: converts the Blender Z-up camera from layers.json into three.js Y-up, and projects world points
// into the bake image (uv with v measured from the BOTTOM of the image, plus distance along the view axis).
import * as THREE from 'three';

export function makeBake(meta) {
  const M = meta.camera.matrix_world_blender_zup; // row-major 4x4
  // three = C * blender, C maps (x, y, z) -> (x, z, -y). Applied to the camera matrix: rows become (r0, r2, -r1).
  const m = new THREE.Matrix4().set(
    M[0][0], M[0][1], M[0][2], M[0][3],
    M[2][0], M[2][1], M[2][2], M[2][3],
    -M[1][0], -M[1][1], -M[1][2], -M[1][3],
    0, 0, 0, 1);
  // M maps camera-local -> Blender world; C maps Blender world -> three world. The camera's local frame is the same
  // in both programs (looks down local -Z, +Y up in the image), so camera-local -> three world is simply C * M.
  const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
  m.decompose(position, quaternion, scale);
  const [W, H] = meta.resolution;
  const ow = meta.camera.ortho_scale, oh = ow * H / W;
  const inv = m.clone().invert();
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
  const tmp = new THREE.Vector3();
  return {
    matrix: m, inverse: inv, position, quaternion, scale, forward, right, up,
    width: W, height: H, ow, oh, near: meta.camera.clip_start, far: meta.camera.clip_end,
    // world (three) -> { u, v (0..1, v from bottom), depth }
    project(p, out = {}) {
      tmp.copy(p).applyMatrix4(inv);
      out.u = tmp.x / ow + 0.5; out.v = tmp.y / oh + 0.5; out.depth = -tmp.z; out.x = tmp.x; out.y = tmp.y;
      return out;
    },
    // bake-plane coordinates (x right, y up, metres from frame centre) + distance -> world (three)
    unproject(x, y, depth, out = new THREE.Vector3()) {
      return out.set(x, y, -depth).applyMatrix4(m);
    },
    blenderToThree(b) { return new THREE.Vector3(b[0], b[2], -b[1]); },
    threeToBlender(v) { return [v.x, -v.z, v.y]; },
  };
}
