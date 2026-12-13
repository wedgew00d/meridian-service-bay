// MERIDIAN 0.4.0   |   Static bay light transport
// The dynamic rig, crane carriage, cargo vehicle and work arms are excluded.
// Left-handed basis changes and mirrored components are already baked to world positions.
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <algorithm>
#include <vector>
#include <cstdlib>
using namespace std;
constexpr float PI=3.14159265358979f;
struct V {
 float x=0,y=0,z=0;
 float operator[](int i)const{return i?i==1?y:z:x;}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 V operator*(float f)const{return {x*f,y*f,z*f};}
 V operator/(float f)const{return *this*(1.f/f);}
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V norm(V a){return a/sqrtf(max(1e-20f,dot(a,a)));}
V low(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V high(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
float sq(float a){return a*a;}
float bell(float a){return expf(-sq(a));}
struct Tri{V a,u,v,n,rgb,c,lo,hi;int kind;};
vector<Tri> geo;
struct Block{V lo,hi;int a,b,left=-1,right=-1,axis=0;};
vector<Block> tree;
int build(int start,int end){
 int j=int(tree.size());
 V lo=geo[start].lo,hi=geo[start].hi;
 for(int i=start+1;i<end;i++){lo=low(lo,geo[i].lo);hi=high(hi,geo[i].hi);}
 tree.push_back({lo,hi,start,end});
 if(end-start>7){
  V e=hi-lo;int a=e.x>e.y?0:1;if(e.z>e[a])a=2;
  int mid=(start+end)/2;
  nth_element(geo.begin()+start,geo.begin()+mid,geo.begin()+end,[a](const Tri& x,const Tri& y){return x.c[a]<y.c[a];});
  int l=build(start,mid),r=build(mid,end);
  tree[j].left=l;tree[j].right=r;tree[j].axis=a;
 }
 return j;
}
float inv(float x){return 1.f/(abs(x)<1e-9f?1e-9f:x);}
int ray(V p,V d,float &best,bool stop=false){
 V recip={inv(d.x),inv(d.y),inv(d.z)};
 int id=-1,stack[64],top=1;stack[0]=0;
 while(top){
  const Block& b=tree[stack[--top]];
  V x=(b.lo-p)*recip,y=(b.hi-p)*recip,l=low(x,y),h=high(x,y);
  if(max(max(l.x,l.y),max(l.z,.003f))>min(min(h.x,h.y),min(h.z,best)))continue;
  if(b.left>=0){
   bool rev=d[b.axis]<0;stack[top++]=rev?b.left:b.right;stack[top++]=rev?b.right:b.left;
  }else for(int j=b.a;j<b.b;j++){
   const Tri& f=geo[j];
   V u=cross(d,f.v),v=p-f.a;float t=dot(f.u,u);if(abs(t)<1e-9f)continue;
   t=1.f/t;
   float a=dot(v,u)*t;
   if(a<0||a>1)continue;
   V w=cross(v,f.u);
   float c=dot(d,w)*t;if(c<0||a+c>1)continue;
   float hit=dot(f.v,w)*t;
   if(hit>.003f&&hit<best){if(stop)return j;best=hit;id=j;}
  }
 }
 return id;
}
// Single diffuse bounce. Occlusion here comes from the traced visibility of both
// the receiver-to-hit ray and the hit-to-softbox segment.
V sample(V p,V d,bool capture,float jitter){
 float t=120;
 int id=ray(p,d,t);
 if(id<0){
   float bend=d.y+.24f+.34f*sq(d.z+.41f);
   return capture?V{.021f,.056f,.109f}+V{.61f,1.16f,1.91f}*(.32f*bell(bend*2.f)+1.6f*bell(bend*12.f)):V{};
 }
 const Tri &m=geo[id];
 if(m.kind>=3&&m.kind<10)return capture?m.rgb*((m.kind-1)*2.28f):V{};
 V h=p+d*t,n=dot(m.n,d)<0?m.n:m.n*(-1);
 V albedo=m.kind==13?V{.105f,.122f,.146f}:m.rgb;
 V key={-1.7f+5*jitter,18.1f,-5.6f+2.7f*jitter};
 V delta=key-h;
 float len=sqrtf(dot(delta,delta));
 V l=delta/len;
 float ndl=max(0.f,dot(n,l));
 float vis=len-.13f;
 if(ndl>0&&ray(h+n*.013f,l,vis,true)>=0)ndl*=.042f;
 float beam=bell((h.x+1.2f)*.094f)*bell((h.z+3)*.071f);
 V illumination=V{.054f,.069f,.098f}*(1.f+.47f*n.y)
 +V{3.01f,3.6f,4.46f}*(ndl*(.28f+.84f*beam)*340.f/(80.f+sq(len)));
 float wall=bell((abs(h.x)-15.f)*.23f)+bell((h.z+21.f)*.51f);
 float step=bell(remainderf(h.y-3.7f,5.27f)*1.1f);
 float floorLamps=bell((abs(h.x)-5.94f)*.84f)*bell(h.y*.64f);
 illumination=illumination+V{1.54f,.502f,.109f}*(wall*step*.67f+floorLamps*.74f);
 float window=bell((h.x-15.f)*.059f)*bell((h.z+7.8f)*.081f)*bell((h.y-7)*.076f);
 illumination=illumination+V{.44f,.88f,1.63f}*(window*max(.09f,dot(n,norm(V{17,8,-8}-h))));
 V val=illumination*albedo;
 if(capture&&m.kind==2)val=val+V{.12f,.15f,.18f}*sq(1-abs(dot(d,n)));
 return val;
}
void pack(uint8_t* b,V c,float span){
 for(int k=0;k<3;k++)b[k]=uint8_t(min(255.f,.5f+255.f*sqrtf(max(0.f,c[k])/span)));
 b[3]=255;
}
void write(const char* name,const vector<uint8_t>&a){
 FILE *f=fopen(name,"wb");if(!f||fwrite(a.data(),1,a.size(),f)!=a.size())abort();fclose(f);
}
int main(int argc,char**argv){
 FILE *f=fopen(argv[1],"rb");if(!f)return 1;
 float q[13];
 while(fread(q,sizeof(float),13,f)==13){
  V a={q[0],q[1],q[2]},b={q[3],q[4],q[5]},c={q[6],q[7],q[8]};
  V n=norm(cross(b-a,c-a));if(dot(n,n)<.8f)continue;
  geo.push_back({a,b-a,c-a,n,{q[9],q[10],q[11]},(a+b+c)/3,low(a,low(b,c)),high(a,high(b,c)),int(q[12])});
 }
 fclose(f);build(0,int(geo.size()));
 printf("%zu static triangles, %zu nodes\n",geo.size(),tree.size());fflush(stdout);
 constexpr int X=33,Y=19,Z=37,Q=X*Y*Z,RAYS=176;
 vector<uint8_t> field(Q*6*4);
 #pragma omp parallel for schedule(dynamic,32)
 for(int i=0;i<Q;i++){
   V p={float(i%X-16),.37f+float(i/X%Y),-21.f+1.25f*float(i/(X*Y))};
   V sum[6]={};float weight[6]={};
   float offset=fmodf(i*1.7548777f,PI*2);
   for(int j=0;j<RAYS;j++){
    float z=2*(j+.5f)/RAYS-1,r=sqrtf(1-z*z),a=2.39996323f*j+offset;
    V d={r*cosf(a),z,r*sinf(a)};
    V c=sample(p,d,false,sinf(2.15634f*j+offset));
    for(int k=0;k<3;k++){
     int index=k*2+(d[k]<0);
     float w=abs(d[k]);
     sum[index]=sum[index]+low(c,{1.5f,1.5f,1.5f})*w;
     weight[index]+=w;
    }
   }
   for(int k=0;k<6;k++)pack(&field[(i+k*Q)*4],sum[k]/weight[k],.43f);
 }
 write("lighting/bounce.rgba",field);
 puts("directional irradiance complete");fflush(stdout);
 constexpr int W=512,H=256;
 vector<uint8_t> env(W*H*3*4);
 #pragma omp parallel for schedule(dynamic,64)
 for(int i=0;i<W*H*3;i++){
  int x=i%W,y=i/W%H,z=i/(W*H);
  V p={0,2.5f+4.5f*z,0},c;
  for(int j=0;j<4;j++){
   float a=((x+.25f+(j%2)*.5f)/W-.5f)*PI*2;
   float b=((y+.25f+(j/2)*.5f)/H-.5f)*PI;
   V d={sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};
   c=c+sample(p,d,true,-.75f+.5f*j);
  }
  pack(&env[i*4],c*.25f,16.f);
 }
 write("lighting/probes.rgba",env);
 puts("specular probes complete");
}
