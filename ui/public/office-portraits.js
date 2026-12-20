import * as THREE from 'three';

// Chụp cả hàng chân dung vào một bộ đệm riêng, chỉ một lần khi mở sổ trực.
// Bản sao dùng chung hình học, không chạm đến tư thế đang diễn trong vườn.
export function portraits(renderer, environment, stations) {
  const stage = new THREE.Scene();
  stage.environment = environment;
  stage.environmentIntensity = .42;
  const key = new THREE.DirectionalLight(0xfff1dd,2.22);
  key.position.set(-2,5,6);
  stage.add(key,new THREE.HemisphereLight(0xfff9e8,0xe9c4a2,1.52));
  const size = 128, count = stations.size, width = size*count;
  const lens = new THREE.OrthographicCamera(0,1.52*count,1.78,.26,.1,10);
  lens.position.z=4;
  const images = new Map();
  let i=0;
  for (const [id,{figure:f}] of stations) {
    const body = f.body.clone();
    const part = node => body.children[f.body.children.indexOf(node)];
    const head = part(f.head);
    body.position.set((i+.5)*1.52,0,0);
    body.rotation.set(0,i%2?-.16:.16,0);
    head.rotation.set(.02,0,0);
    head.children[f.head.children.indexOf(f.spinner)].visible=false;
    for (const eye of f.eyes) head.children[f.head.children.indexOf(eye)].scale.y=1;
    head.children[f.head.children.indexOf(f.mouth)].scale.y=1;
    for (const arm of f.arms) part(arm).rotation.set(0,0,0);
    if (f.fan) part(f.fan).visible=false;
    stage.add(body);
    i++;
    const thumb=document.createElement('canvas');
    thumb.width=thumb.height=size;
    thumb.setAttribute('aria-hidden','true');
    images.set(id,thumb);
  }
  const previous=renderer.getRenderTarget();
  const target=new THREE.WebGLRenderTarget(width,size,{colorSpace:THREE.SRGBColorSpace,samples:4});
  const pixels=new Uint8Array(width*size*4);
  try {
    renderer.setRenderTarget(target);
    renderer.render(stage,lens);
    renderer.readRenderTargetPixels(target,0,0,width,size,pixels);
  } finally {
    renderer.setRenderTarget(previous);
    target.dispose();
  }
  i=0;
  for (const thumb of images.values()) {
    const ctx=thumb.getContext('2d'), data=ctx.createImageData(size,size);
    for(let y=0;y<size;y++){
      const src=((size-y-1)*width+i*size)*4;
      data.data.set(pixels.subarray(src,src+size*4),y*size*4);
    }
    ctx.putImageData(data,0,0);
    i++;
  }
  return images;
}
