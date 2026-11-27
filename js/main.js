import { startGame, pauseGame, resumeGame, restartGame, stopGame } from './play.js';

const $ = (id) => document.getElementById(id);
const screens = ['home','game','results'];
let songs = [];
let selectedSong = null;
let audio = new Audio();
audio.preload = 'auto';
audio.volume = 0.78;

function showScreen(name){ screens.forEach(s => $(s).classList.toggle('active',s===name)); window.scrollTo(0,0); }
function toast(message){ const el=$('toast'); el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),1900); }
function mmss(seconds){ const n=Math.max(0,Math.floor(seconds)); return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`; }

async function init(){
 try { const response=await fetch('data/charts.json'); songs=(await response.json()).songs; renderTracks(); }
 catch(e){ toast('Could not load the track library. Try using a local web server.'); }
 $('play-now').addEventListener('click',()=> $('track-section').scrollIntoView({behavior:'smooth'}));
 $('back-home').addEventListener('click',()=>{stopGame();showScreen('home');});
 $('pause-btn').addEventListener('click',pauseGame);
 $('resume-btn').addEventListener('click',resumeGame);
 $('restart-btn').addEventListener('click',restartGame);
 $('retry-btn').addEventListener('click',()=>startSelected());
 $('results-home').addEventListener('click',()=>showScreen('home'));
}
function renderTracks(){
 const grid=$('track-grid'); grid.innerHTML='';
 songs.forEach((song,i)=>{
  const card=document.createElement('article'); card.className='track-card';
  card.innerHTML=`<div class="track-number">TRACK ${String(i+1).padStart(2,'0')} / 06</div><div class="track-title"></div><div class="track-artist"></div><div class="track-meta"><span>${song.bpm} BPM&nbsp; • &nbsp;${mmss(song.duration)}</span><strong>ADAPTIVE CHART</strong><span class="track-play">↗</span></div>`;
  card.querySelector('.track-title').textContent=song.title;
  card.querySelector('.track-artist').textContent=song.artist;
  card.addEventListener('click',()=>{selectedSong=song;startSelected();}); grid.appendChild(card);
 });
}
function startSelected(){
 if(!selectedSong)return;
 audio.pause(); audio.src=selectedSong.file; audio.currentTime=0; audio.muted=true;
 $('game-song-title').textContent=selectedSong.title;
 showScreen('game');
 startGame({song:selectedSong,audio,onResults:showResults,onToast:toast});
}
function showResults(stats){
 $('final-score').textContent=String(stats.score).padStart(7,'0');
 $('final-accuracy').textContent=stats.accuracy.toFixed(1)+'%';
 $('max-combo').textContent=stats.maxCombo;
 $('perfect-count').textContent=stats.perfect;
 $('good-miss').textContent=`${stats.good} / ${stats.miss}`;
 $('result-title').textContent=stats.accuracy>=95?'FLAWLESS.':stats.accuracy>=80?'NICE RUN.':'KEEP THE FLOW.';
 $('result-subtitle').textContent=`${selectedSong.title} · ${selectedSong.artist}`;
 showScreen('results');
}
init();
