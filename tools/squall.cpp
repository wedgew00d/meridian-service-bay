// Optional angular optical-depth bake. C++17, no graphics library or input.
// g++ -std=c++17 -O3 -fopenmp tools/squall.cpp -o /tmp/squall
// /tmp/squall > lighting/squall.rg
#include <cmath>
#include <cstdio>
#include <algorithm>
#include <cstdint>
constexpr int W=2048,H=320;
using namespace std;
struct P{
 float x,y,z;
 P operator +(P b) const{return {x+b.x,y+b.y,z+b.z};}
 P operator *(float s) const{return {x*s,y*s,z*s};}
};
float table[128*128*128];
float lerpf(float a,float b,float t){return a+(b-a)*t;}
float sstep(float t){t=clamp(t,0.f,1.f);return t*t*(3.f-2.f*t);}
float noise(P p){
 int x=floor(p.x),y=floor(p.y),z=floor(p.z);
 float u=sstep(p.x-x),v=sstep(p.y-y),w=sstep(p.z-z);
 auto get=[](int a,int b,int c){return table[((a&127)<<14)+((b&127)<<7)+(c&127)];};
 auto col=[&](int a,int b){return lerpf(get(a,b,z),get(a,b,z+1),w);};
 return lerpf(lerpf(col(x,y),col(x,y+1),v),lerpf(col(x+1,y),col(x+1,y+1),v),u);
}
float rho(P p,int n){
 float layer=sstep((p.y-.45f)*2.7f)*sstep((2.02f-p.y)*2.f);
 if(layer<.001f)return 0;
 float major=noise({p.x*.42f+4.61f,p.y*.54f,p.z*.36f+7.2f});
 float warp=noise(p*1.45f+P{1.8f,3.1f,9.7f});
 P t={p.x*.98f+warp*.42f,p.y*1.36f+warp*.31f,p.z-1.36f+warp*.49f};
 float f=.44f*major,amp=.281f;
 for(int i=0;i<n;i++){
  f+=amp*noise(t);
  amp*=.52f;
  t={1.72f*t.x-1.11f*t.z+3.7f,2.09f*t.y,1.11f*t.x+1.72f*t.z};
 }
 return max(0.f,(f-.414f)*layer-.14f*(1.f-layer))*9.f;
}
uint8_t pixel[H][W][2];
int main(){
 uint32_t a=1330019;
 for(float& f:table){a=a*1664525u+1013904223u;f=(a>>8)/16777216.f;}
 const P sun={-.504f,.374f,-.779f};
 #pragma omp parallel for schedule(dynamic)
 for(int j=0;j<H;j++){
  for(int i=0;i<W;i++){
   const float angle=((i+.5f)/W-.5f)*6.2831853f,elevation=(j+.5f)/H*.925f;
   const P d={sin(angle)*cos(elevation),sin(elevation),-cos(angle)*cos(elevation)};
   float start=.45f/d.y,stepSize=min(.127f,.020f/d.y);
   float transmission=1.f,light=0,weight=0;
   for(float s=start;s<min(47.f,2.05f/d.y)&&transmission>.007f;s+=stepSize){
    P p=d*s;
    float k=rho(p,7);
    if(k<.002f)continue;
    float delta=transmission*(1.f-exp(-5.7f*k*stepSize));
    float shadow=0,L=.064f;
    for(int m=0;m<6;m++){
     shadow+=rho(p+sun*L,4)*L;
     L*=1.91f;
    }
    float thin=exp(-shadow*2.2f),sky=exp(-shadow*.48f);
    light+=delta*(.04f+.09f*p.y+.39f*thin+.43f*sky);
    weight+=delta*min(1.f,s*.054f);
    transmission-=delta;
   }
   pixel[j][i][0]=uint8_t(clamp(light+transmission,0.f,1.f)*255+.5f);
   pixel[j][i][1]=uint8_t(clamp(weight+transmission,0.f,1.f)*255+.5f);
  }
 }
 fwrite(pixel,1,sizeof(pixel),stdout);
}
