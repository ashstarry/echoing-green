// One shared focus for fireworks and every resident's gaze (Blender Z-up).
export const FIREWORK_FOCUS=[-4.6,3.758281338,6.8]; // approved position (over the restaurant's west end); it may overlap backdrop tree tips
export const EVENT_GAZE_PITCH=-.46;

export function needsClearPromenade(kind){return ['festival','market','supper','reunion','quiet','tea_service','umbrella_walk','leaf_sweep','parcel_handoff'].includes(kind)||!!kind?.startsWith('paper_');}
