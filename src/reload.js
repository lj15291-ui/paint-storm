/* the reload, step by step (fractions of the whole reload). The body animation, the balls in the pod,
   the ammo count and the sounds all read the same timeline, so the count goes up as each ball drops in. */
export const RL={
 T:2.4,          /* seconds */
 lidOpen:[.08,.16],   /* left hand flips the hopper lid open */
 grab:.27,            /* pod out of the belt pouch */
 cap:[.40,.44],       /* thumb flips the pod's cap */
 tilt:[.42,.49],      /* pod turned open end down over the hopper */
 pour:[.50,.71],      /* first and last ball leave the pod */
 fall:.034,           /* a ball's drop into the hopper */
 toss:.76,            /* empty pod thrown away */
 lidClose:[.85,.91],  /* hand snaps the lid shut */
 N:27                 /* balls shown in a pod */
};
const cl=x=>x<0?0:x>1?1:x,sm=x=>{x=cl(x);return x*x*(3-2*x);};
/* the pod carries only what the hopper is missing (a full pod is RL.N balls for an empty hopper), never fewer than 3;
   the balls leave one after another at a steady rate from the start of the pour */
const GAP=(RL.pour[1]-RL.pour[0])/(RL.N-1);
export function podCount(frac){return Math.max(3,Math.min(RL.N,Math.round(RL.N*(1-(frac||0)))));}
export const launchT=i=>RL.pour[0]+i*GAP;
/* balls already in the hopper at reload time t (n in the pod) */
export function ballsIn(t,n=RL.N){if(t<RL.pour[0]+RL.fall)return 0;return Math.min(n,Math.floor((t-RL.fall-RL.pour[0])/GAP)+1);}
/* balls that have left the pod */
export function ballsOut(t,n=RL.N){if(t<RL.pour[0])return 0;return Math.min(n,Math.floor((t-RL.pour[0])/GAP)+1);}
/* how full the hopper is (0..1) during a reload that started at frac */
export function fillAt(t,frac){const n=podCount(frac);return Math.min(1,(frac||0)+(1-(frac||0))*ballsIn(t,n)/n);}
/* the hopper lid: 0 shut .. 1 open */
export function lidAt(t){if(!(t>0))return 0;return t<RL.lidClose[0]?sm((t-RL.lidOpen[0])/(RL.lidOpen[1]-RL.lidOpen[0])):1-sm((t-RL.lidClose[0])/(RL.lidClose[1]-RL.lidClose[0]));}
/* ammo while reloading: from what was left, up to a full hopper, one ball at a time */
export function ammoAt(t,from,mag){const n=podCount(from/mag);return Math.round(from+(mag-from)*ballsIn(t,n)/n);}
export {sm as rlSmooth};
