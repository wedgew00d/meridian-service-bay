// MERIDIAN. Fixed-step local smoke cache. Axes in grid cells, time in ticks.
// Build with g++ -O3 -std=c++17 -fopenmp tools/plume.cpp -o plume
#include <cmath>
#include <vector>
#include <cstdint>
#include <algorithm>
#include <cstdio>
using namespace std;
constexpr int W=56,H=84,D=48,Y=W,Z=W*H,N=Z*D;
struct V{
 float x,y,z;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float a)const{return {a*x,a*y,a*z};}
 float len()const{return sqrtf(x*x+y*y+z*z);}
};
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
float sat(float x){return clamp(x,0.f,1.f);}
template<class F> F mix(F a,F b,float t){return a+(b-a)*t;}
struct Stencil{
 int i;float x,y,z;
 Stencil(V p){
   x=clamp(p.x,0.f,W-1.001f);y=clamp(p.y,0.f,H-1.001f);z=clamp(p.z,0.f,D-1.001f);
   i=int(x)+int(y)*Y+int(z)*Z;x-=int(x);y-=int(y);z-=int(z);
 }
 template<class F>F get(const vector<F>& f)const{
   const F* a=&f[i];
   return mix(mix(mix(a[0],a[1],x),mix(a[Y],a[Y+1],x),y),
    mix(mix(a[Z],a[Z+1],x),mix(a[Z+Y],a[Z+Y+1],x),y),z);
 }
 float limit(const vector<float>& f,float v)const{
   float lo=f[i],hi=lo;
   for(int k:{1,Y,Y+1,Z,Z+1,Z+Y,Z+Y+1}){lo=min(lo,f[i+k]);hi=max(hi,f[i+k]);}
   return clamp(v,lo,hi);
 }
};
vector<V> vel(N),temp(N),omega(N);
vector<float> ink(N),forwardD(N),corrected(N),curl(N),divergence(N),pressure(N),nextP(N);
#define CELLS _Pragma("omp parallel for schedule(static)") for(int z=1;z<D-1;z++)for(int y=1;y<H-1;y++)for(int x=1,i=x+y*Y+z*Z;x<W-1;x++,i++)
void tick(int t){
 const float a=t*6.2831853f/288.f;
 const float burst=powf(sat(.49f+.54f*sinf(3*a+.22f)),4)+.56f*powf(sat(sinf(5*a-.7f)),6);
 const float strength=.41f+1.04f*burst;
 const float wind=.033f*sinf(a*2.f)+.011f;
 // Semi-Lagrangian transport with midpoint departure and bounded scalar correction.
 CELLS {
   V p={float(x),float(y),float(z)};
   Stencil back(p-Stencil(p-vel[i]*.5f).get(vel));
   temp[i]=back.get(vel)*.995f;
   forwardD[i]=back.get(ink);
 }
 CELLS {
   V p={float(x),float(y),float(z)};
   float error=ink[i]-Stencil(p+vel[i]).get(forwardD);
   corrected[i]=.989f*Stencil(p-vel[i]).limit(ink,forwardD[i]+.465f*error);
   V f=temp[i];
   f.y+=.034f*sqrtf(corrected[i])+.053f*(.47f-f.y); f.x*=.984f;f.z*=.984f;
   float rise=sat(y/61.f);
   f.x+=rise*.0072f*(wind*6.f+.11f*sinf(.169f*z+3.f*a));
   f.z+=rise*.0011f*cosf(.159f*x+2.f*a);
   if(y<10){
    float dx=x-27.5f, dz=z-23.5f;
    float d2=dx*dx+dz*dz;
    float inflow=sat((22.f-d2)*.096f)*sat((7-y)*.22f);
    float edge=sat((29.f-d2)*.12f)*sat((8-y)*.31f);
    float agitation=.086f*sinf(.54f*dx+1.11f*dz+23.f*a);
    f=mix(f,V{.24f*sinf(6.f*a)+agitation-.018f*dz,strength+.17f*cosf(dx*.57f+12*a),
           .19f*cosf(7.f*a)-agitation+.025f*dx},inflow*.68f);
    corrected[i]=mix(corrected[i],(.30f+.42f*burst)*(1.f+agitation*2.6f),edge*.81f);
   }
   vel[i]=f;
 }
 ink.swap(corrected);
 // Restore rolling billows lost to resampling.
 CELLS {
   V dx=vel[i+1]-vel[i-1],dy=vel[i+Y]-vel[i-Y],dz=vel[i+Z]-vel[i-Z];
   omega[i]=V{dy.z-dz.y,dz.x-dx.z,dx.y-dy.x}*.5f;curl[i]=omega[i].len();
 }
 CELLS {
   V g={curl[i+1]-curl[i-1],curl[i+Y]-curl[i-Y],curl[i+Z]-curl[i-Z]};
   V w=vel[i]+cross(g,omega[i])*(.126f/(.001f+g.len()));
   vel[i]=w*min(1.f,1.85f/(w.len()+.0001f));
 }
 // Open lower boundary with a circular inlet, closed beyond the collar.
 for(int z=1;z<D-1;z++)for(int x=1;x<W-1;x++){
   float dx=x-27.5f,dz=z-23.5f;
   vel[x+z*Z].y=.47f+strength*sat((23.f-dx*dx-dz*dz)*.12f);
 }
 // Paired backward divergence and forward gradient avoid odd/even pressure oscillation.
 CELLS {
   divergence[i]=vel[i].x-vel[i-1].x+vel[i].y-vel[i-Y].y+vel[i].z-vel[i-Z].z;
   pressure[i]*=.84f;
 }
 for(int it=0;it<17;it++){
   CELLS { nextP[i]=(pressure[i+1]+pressure[i-1]+pressure[i+Y]+pressure[i-Y]+pressure[i+Z]+pressure[i-Z]-divergence[i])*(1.f/6.f); }
   pressure.swap(nextP);
 }
 CELLS {
   float p=pressure[i];
   vel[i]=vel[i]-V{pressure[i+1]-p,pressure[i+Y]-p,pressure[i+Z]-p};
 }
}
int main(int argc,char** argv){
 FILE* fp=fopen(argc>1?argv[1]:"plume.raw","wb");if(!fp)return 1;
 vector<uint8_t> field(N);
 for(int t=-144;t<336;t++){
   tick(t);
   if(t<0||t%4)continue;
   double mass=0;int n=0;
   CELLS {
    float fade=sat((H-y-2)*.05f)*sat((min(x,W-x-1)-1)*.15f)*sat((min(z,D-z-1)-1)*.18f);
    float rho=sat((ink[i]-.003f)*1.13f*fade);
    field[i]=(uint8_t)roundf(63.f*sqrtf(rho));
   }
   for(auto density:field){mass+=density*density/3969.f;n+=density!=0;}
   if(t%24==0)fprintf(stderr,"%d %.1f %d\n",t,mass,n);
   if(fwrite(field.data(),1,N,fp)!=N)return 2;
 }
 fclose(fp);
}
