import {GLTFLoader} from '../libs/GLTFLoader.js';
import {safeAssetPath} from './validation.js';
import * as THREE from '../libs/three.module.js';
export class ModelLoader {
  constructor({root=new URL('../',import.meta.url),assets={},onWarning=()=>{}}={}) {this.root=root;this.assets=assets;this.onWarning=onWarning;this.urls=[];this.manager=new THREE.LoadingManager();
    this.manager.setURLModifier(url=>{
      if(url.startsWith('blob:')) return url;
      if(url.startsWith('data:')) return url; // embedded GLTF buffers only; resource links never use data URLs
      const resolved=new URL(url,this.root),base=new URL(this.root);
      if(resolved.origin!==base.origin||!resolved.pathname.startsWith(base.pathname)) throw Error('模型的外部依賴已封鎖。');
      const path=decodeURIComponent(resolved.pathname.slice(base.pathname.length));
      if(!safeAssetPath(path)) throw Error('模型依賴路徑不安全。');
      if(this.assets[path]) {const u=URL.createObjectURL(new Blob([this.assets[path]]));this.urls.push(u);return u;}
      return resolved.href;
    });
  }
  async load(path,fallback) {
    if(!path)return fallback();
    if(!safeAssetPath(path)){this.onWarning('不安全模型路徑，已使用替代模型。');return fallback();}
    try {const gltf=await new GLTFLoader(this.manager).loadAsync(new URL(path,this.root).href);return gltf.scene;}
    catch {this.onWarning(`模型 ${path} 載入失敗，已顯示幾何替代模型。`);return fallback();}
  }
  dispose(){for(const u of this.urls)URL.revokeObjectURL(u);this.urls=[];}
}
