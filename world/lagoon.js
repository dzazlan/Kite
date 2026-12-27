// How high the lagoon's own swell stands at a place: the same sum as chop() in shaders.js, for whoever rides on it. x, z: metres from the middle of the map, t: seconds, wx, wz: where the wind blows to
const {sin,cos,exp}=Math;
export function lagoonWave(x,z,t,wx,wz){
  const turn=a=>[cos(a)*wx-sin(a)*wz,sin(a)*wx+cos(a)*wz],d=turn(.12),e=turn(-.46),n=-d[1]*x+d[0]*z;
  const a=(d[0]*x+d[1]*z)*.2027-1.41*t+1.1*sin(n*.031+1)+.7*sin(n*.0127-t*.05),b=(e[0]*x+e[1]*z)*.3307-1.8*t+.9*sin(n*.043);
  const g=.36*(.55+.22*sin(x*.017+z*.011+n*.021-t*.08)+.23*sin(n*.071+x*.009+t*.05)),k=.19*(.6+.4*sin(z*.023-n*.017+t*.06));
  return(exp(1.5*(sin(a)-1))-.35)*g+(exp(1.5*(sin(b)-1))-.35)*k}
