// The bow of the wing as plain numbers, for those who have to know where its front tube is and draw nothing (landlaunch.js). kite.js has the same shape from WING; tests/landlaunch.test.mjs sees to it that they stay the same.
export const WING_R=1.74,ARCH=1.98,SWEEP=.98;
const round=a=>ARCH*(.72*a+.28*a*a*a);
/** the way out from the middle of the bow at a, from -1 to 1 */
export const out=a=>[Math.sin(round(a)),Math.cos(round(a)),0];
/** how far forward the front edge is there (m) */
export const lead=a=>.55-SWEEP*Math.abs(a)**2.4;
