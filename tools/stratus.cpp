// Offline only. g++ -O3 -std=c++17 -fopenmp tools/stratus.cpp -o /tmp/stratus && /tmp/stratus
// Eight optically integrated sections. RGBA = premultiplied direct light,
// sky exposure, foreground depth and density. All colours are set at runtime.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <vector>
using namespace std;
constexpr int W=448,H=384,D=144,N=128;
float samples[N*N*N];
unsigned char atlas[H*2][W*4][4];
inline float sat(float a){return clamp(a,0.f,1.f);}
inline float grad(float x){return x*x*(3-2*x);}
inline float mix(float a,float b,float t){return a+(b-a)*t;}
inline float noise(float x,float y,float z){
 int i=floorf(x),j=floorf(y),k=floorf(z);
 float u=grad(x-i),v=grad(y-j),w=grad(z-k);
 auto row=[&](int b,int c){
  float *p=samples+N*((b&127)+N*(c&127));
  return mix(p[i&127],p[(i+1)&127],u);
 };
 return mix(mix(row(j,k),row(j+1,k),v),mix(row(j,k+1),row(j+1,k+1),v),w);
}
struct Puff{float x,y,z,r;};
void bake(int n){
 uint32_t s=84+n*31;
 auto rnd=[&](){s=s*1664525u+1013904223u;return float(s>>8)/16777216;};
 vector<Puff> p;
 float height[]={.8,.56,.46,.31,.86,.54,.66,.36};
 float a=height[n];
 for(int i=0;i<10;i++){
  float x=.17f*i-.77f,b=1-fabs(x),r=.13f+.16f*rnd()*b;
  p.push_back({x,-.36f+r*.37f+rnd()*.08f,rnd()*.36f-.17f,r});
 }
 for(int i=0;i<11;i++){
  float x=rnd()*1.15f-.57f, u=rnd(),y=-.23f+a*u*(1-1.09f*x*x);
  float r=.18f+.14f*rnd();
  p.push_back({x,y,rnd()*.42f-.21f,r});
  if(y>0)p.push_back({x,y*.5f-.13f,0,.32f});
 }
 for(int i=0;i<109;i++){
  auto q=p[int(rnd()*p.size())];float t=rnd()*6.283f,b=rnd()*3.14f;
  p.push_back({q.x+q.r*.9f*cosf(t)*sinf(b),q.y+q.r*.85f*sinf(t)*sinf(b),q.z+q.r*.87f*cosf(b),q.r*(.22f+.44f*rnd())});
 }
 vector<float> tau(W*D),sky(W*D),next(W*D);
 float seed=n*15.79f;
 for(int j=H-1;j>=0;--j){
  for(int i=0;i<W;i++){
   float x=(i+.5f)*2.4f/W-1.2f,y=(j+.5f)*2.16f/H-1.08f;
   // Limit distance evaluations to puffs touching this column.
   float d2[156],z0[156],r[156];int count=0;
   for(auto q:p){
    float dx=x-q.x,dy=y-q.y,e=dx*dx+dy*dy;
    if(e<(q.r+.162f)*(q.r+.162f)){
     d2[count]=e;z0[count]=q.z;r[count++]=q.r;
    }
   }
   float lt=0,amb=0,dep=0,tr=1;
   for(int k=D-1;k>=0;k--){
    float z=(k+.5f)*1.7f/D-.85f,ds=-1;
    int o=i*D+k;
    for(int a=0;a<count;a++)ds=max(ds,r[a]-sqrtf(d2[a]+(z-z0[a])*(z-z0[a])));
    float rho=0;
    if(ds>-.159f){
     float v=.163f,fr=7.8f;
     for(int a=0;a<6;a++){
      float w=noise(fr*x+seed,fr*y,fr*z);
      ds+=v*(.53f-fabsf(w*2-1));fr*=2.04f;v*=.57f;
     }
     rho=sat((ds+.004f)*25)*sat((1.16f-abs(x))*8)*sat((1.04f-abs(y))*11);
    }
    // Integrate optical depth from the previous scanline towards the sun.
    float d=i<W-2&&k>0?mix(mix(tau[o+D],tau[o+2*D],.12f),mix(tau[o+D-1],tau[o+2*D-1],.12f),.44f):0;
    next[o]=d+.16f*rho;
    sky[o]+=.09f*rho;
    if(rho<=0||tr<.001f)continue;
    float w=tr*(1-expf(-.72f*rho));
    lt+=w*(.72f*expf(-d*1.41f)+.28f*expf(-d*.31f));
    amb+=w*(.54f*expf(-sky[o]*.43f)+.46f*sat(.47f+y*.7f+z*.18f));
    dep+=w*(.5f+z*.58f);tr-=w;
   }
   auto b=atlas[H*(n/4)+j][W*(n%4)+i];
   auto pack=[](float a){return (unsigned char)roundf(sat(a)*255);};
   b[0]=pack(lt);b[1]=pack(amb);b[2]=pack(dep);b[3]=pack(1-tr);
  }
  tau.swap(next);
 }
}
int main(){
 uint32_t s=157;
 for(float& v:samples){s=s*1664525u+1013904223u;v=float(s>>8)/16777216;}
 #pragma omp parallel for num_threads(6)
 for(int n=0;n<8;n++)bake(n);
 FILE* out=fopen("lighting/stratus.rgba","wb");if(!out)return 1;
 fwrite(atlas,1,sizeof atlas,out);fclose(out);
}
