export function createAudio() {
  let ctx,master,air,buff,muted=false,paused=false,nextBird=0;
  function start() {
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();
      master=ctx.createGain();master.gain.value=muted||paused?0:.38;master.connect(ctx.destination);
      buff=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
      const samples=buff.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      const wind=ctx.createBufferSource();wind.buffer=buff;wind.loop=true;
      air=ctx.createBiquadFilter();air.type='lowpass';air.frequency.value=165;
      const ambience=ctx.createGain();ambience.gain.value=.35;
      wind.connect(air).connect(ambience).connect(master);wind.start();
      const rumble=ctx.createOscillator(), low=ctx.createGain(), tremolo=ctx.createOscillator(), oscillation=ctx.createGain();
      rumble.type='sine';rumble.frequency.value=52;low.gain.value=.011;
      tremolo.frequency.value=.19;oscillation.gain.value=.009;
      tremolo.connect(oscillation).connect(low.gain);rumble.connect(low).connect(master);rumble.start();tremolo.start();
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function setMuted(value){muted=value;if(master)master.gain.setTargetAtTime(muted||paused?0:.38,ctx.currentTime,.10);}
  function setPaused(value){paused=value;setMuted(muted);}
  function noise(frequency,volume,length,high=580) {
    if(!ctx||paused||muted)return;
    const t=ctx.currentTime,source=ctx.createBufferSource(),lp=ctx.createBiquadFilter(),hp=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=buff;lp.type='lowpass';lp.frequency.value=frequency;hp.type='highpass';hp.frequency.value=high;
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    source.connect(lp).connect(hp).connect(gain).connect(master);source.start(t,Math.random()*2.2,length+.02);
  }
  function tone(freq,end,vol,length,delay=0){
    if(!ctx||paused||muted)return;
    const t=ctx.currentTime+delay,osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+length);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+.02);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(gain).connect(master);osc.start(t);osc.stop(t+length+.02);
  }
  function update(indoors){
    if(!ctx||paused||muted)return;
    air.frequency.setTargetAtTime(indoors?66:170,ctx.currentTime,.5);
    if(!indoors&&ctx.currentTime>nextBird){
      nextBird=ctx.currentTime+5+Math.random()*9;
      tone(2450,1710,.015,.12);tone(2230,2920,.011,.105,.17);tone(2680,1850,.008,.095,.29);
    }
  }
  return {start,setMuted,setPaused,update,
    step:(indoors,strong=false)=>{noise(indoors?1090:1900,strong?.34:.20,.13,indoors?140:310);tone(102,49,strong?.10:.046,.11);},
    bell:()=>{tone(1330,1310,.065,.43);tone(1940,1910,.028,.27);},
    door:()=>noise(850,.20,.29,135),
    finish:()=>{tone(392,392,.090,.43);tone(494,494,.080,.41,.12);tone(587,587,.08,.57,.24);}
  };
}
