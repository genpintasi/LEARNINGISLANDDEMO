import {safeGreetingAudio} from './greeting-data.js';
// Only supplied, local recordings. A rejected autoplay attempt remains retryable.
export class GreetingAudio {
  constructor({root=new URL('../../',import.meta.url),assets={},makeAudio=()=>new Audio(),urls=URL}={}){Object.assign(this,{root,assets,makeAudio,urls});this.token=0;}
  async play(path){
    this.stop();if(!path||!safeGreetingAudio(path))return false;const token=this.token,audio=this.makeAudio();this.audio=audio;
    audio.preload='none';if(this.assets[path]){this.blob=this.urls.createObjectURL(new Blob([this.assets[path]]));audio.src=this.blob;}else audio.src=new URL(path,this.root).href;
    try{await audio.play();if(token!==this.token){audio.pause();return false;}return true;}catch{return false;}
  }
  stop(){this.token++;if(this.audio){this.audio.pause();this.audio.removeAttribute('src');this.audio.load();this.audio=null;}if(this.blob){this.urls.revokeObjectURL(this.blob);this.blob=null;}}
  dispose(){this.stop();}
}
