globalThis.Squeeze=(()=>{
// exp and log from plain arithmetic, so every browser gets the same bits
const EXP=x=>{const y=x/1024;let r=1+y*(1+y/2*(1+y/3*(1+y/4)));for(let i=0;i<10;i++)r*=r;return r};
const LOG=v=>{let k=0;while(v>1.5){v/=2;k++}while(v<.75){v*=2;k--}const z=(v-1)/(v+1),q=z*z;let s=0;for(let i=41;i>0;i-=2)s=s*q+1/i;return 2*z*s+k*0.6931471805599453};
// Context-mixing compressor (orders 1-6 + word + long match), primed with shared text both sides hold.
const MAX=150000,N=8,BITS=20,M=(1<<BITS)-1;
const st=new Float64Array(4096);for(let i=0;i<4096;i++){const p=(i+.5)/4096;st[i]=LOG(p/(1-p))}
class CM{
 constructor(){this.t=Array.from({length:N},()=>new Uint16Array(1<<BITS).fill(32768));this.n=Array.from({length:N},()=>new Uint8Array(1<<BITS));this.w=new Float64Array(256*(N+1)).fill(.3);this.h=new Uint32Array(N);this.i=new Int32Array(N);this.x=new Float64Array(N+1);this.buf=[];this.c0=1;this.word=0;this.mt=new Int32Array(1<<BITS);this.mp=0;this.ml=0;this.ctx()}
 clone(){const c=Object.create(CM.prototype);c.t=this.t.map(a=>a.slice());c.n=this.n.map(a=>a.slice());c.w=this.w.slice();c.h=this.h.slice();c.i=this.i.slice();c.x=this.x.slice();c.buf=this.buf.slice();c.c0=1;c.word=this.word;c.mt=this.mt.slice();c.mp=this.mp;c.ml=this.ml;return c}
 ctx(){let h=0;const b=this.buf,L=b.length;for(let o=0;o<7;o++){this.h[o]=Math.imul(h+o+1,0x9E3779B1);if(o<6)h=Math.imul(h^((b[L-1-o]||0)+1),0x2F0B4C47)>>>0}this.h[7]=Math.imul(this.word+99,0x85EBCA6B)}
 p(){let d=0;const c=this.c0,k=c*(N+1);for(let j=0;j<N;j++){let h=Math.imul(this.h[j]^Math.imul(c,0x9E3779B1),0xC2B2AE35);h=(h^(h>>>15))&M;this.i[j]=h;const n=this.n[j][h];d+=this.w[k+j]*(this.x[j]=n?st[this.t[j][h]>>4]*(n>3?1.2:.8):0)}
  let e=0;if(this.ml>0){const pb=this.buf[this.mp]|256,bl=31-Math.clz32(c);if((pb>>(8-bl))===c){const bit=(pb>>(7-bl))&1;e=(bit?1:-1)*Math.min(this.ml,32)/6}else this.ml=0}
  this.x[N]=e;d+=this.w[k+N]*e;this.pr=Math.min(.9998,Math.max(.0002,1/(1+EXP(-Math.max(-12,Math.min(12,d))))));return Math.max(1,Math.min(65535,Math.round(this.pr*65536)))}
 up(bit){const k=this.c0*(N+1),er=(bit-this.pr)*.02;for(let j=0;j<=N;j++)this.w[k+j]+=er*this.x[j];
  for(let j=0;j<N;j++){const h=this.i[j],n=this.n[j][h],t=this.t[j];t[h]+=((bit?65535:0)-t[h])/(n+1.6);if(n<30)this.n[j][h]=n+1}
  this.c0=this.c0*2+bit;if(this.c0>255){const c=this.c0&255;this.c0=1;this.buf.push(c);const L=this.buf.length;this.word=(c>64&&c<91||c>96&&c<123||c>127)?Math.imul(this.word+(c|32),0x2F0B4C47)>>>0:0;
   if(this.ml>0&&this.buf[this.mp]===c){this.mp++;this.ml++}else this.ml=0;
   if(L>=6){let h=0;for(let i=L-6;i<L;i++)h=Math.imul(h^this.buf[i],0x01000193)+7>>>0;h=(h^(h>>>13))&M;if(!this.ml&&this.mt[h]){this.mp=this.mt[h];while(this.ml<32&&this.buf[this.mp-1-this.ml]===this.buf[L-1-this.ml])this.ml++}this.mt[h]=L}this.ctx()}}
 train(s){for(const b of new TextEncoder().encode(s))for(let i=7;i>=0;i--){this.p();this.up(b>>i&1)}return this}}
// 32-bit arithmetic coder
const enc=(m,s)=>{const B=new TextEncoder().encode(s),o=[];let lo=0,hi=0xffffffff;const put=bit=>{const p=m.p(),mid=lo+Math.floor((hi-lo)*p/65536);if(bit)hi=mid;else lo=mid+1;m.up(bit);while(((lo^hi)>>>24)===0){o.push(hi>>>24);lo=(lo<<8)>>>0;hi=((hi<<8)|255)>>>0}};
 for(const b of [B.length>>16,B.length>>8&255,B.length&255,...B])for(let i=7;i>=0;i--)put(b>>i&1);o.push(lo>>>24,lo>>>16&255,lo>>>8&255,lo&255);return Uint8Array.from(o)};
const dec=(m,b)=>{let lo=0,hi=0xffffffff,x=0,q=0;const nx=()=>q<b.length?b[q++]:0;for(let i=0;i<4;i++)x=(x*256+nx())>>>0;const byte=()=>{let c=0;for(let i=0;i<8;i++){const p=m.p(),mid=lo+Math.floor((hi-lo)*p/65536),bit=x<=mid?1:0;if(bit)hi=mid;else lo=mid+1;m.up(bit);c=c*2+bit;while(((lo^hi)>>>24)===0){lo=(lo<<8)>>>0;hi=((hi<<8)|255)>>>0;x=((x<<8)|nx())>>>0}}return c};
 const n=(byte()*256+byte())*256+byte();if(n>MAX)throw new Error('too long');const o=new Uint8Array(n);for(let i=0;i<n;i++)o[i]=byte();return new TextDecoder().decode(o)};
return {CM,enc,dec};})();
if(typeof module!=='undefined')module.exports=globalThis.Squeeze;
