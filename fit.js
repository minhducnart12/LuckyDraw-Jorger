// Adjust to the actual available viewport, including browser toolbars and zoom.
const desktopLayout = matchMedia('screen and (min-width:901px)');
let scheduledFit = 0;
function fitScreen(){
 cancelAnimationFrame(scheduledFit);
 scheduledFit = requestAnimationFrame(()=>{
   const main=document.querySelector('main');
   const results=document.querySelector('#results');
   const presenting=results.classList.contains('presenting');
   main.style.zoom='';
   results.style.zoom='';
   if(!desktopLayout.matches)return;
   if(!document.querySelector('#stage').hidden){
     for(const panel of document.querySelectorAll('#stage .panel')){
       panel.style.zoom='';
       if(panel.scrollHeight>panel.clientHeight+1){
         panel.style.zoom=String((panel.clientHeight-3)/panel.scrollHeight);
       }
     }
     return;
   }
   const room=innerHeight-(presenting?0:document.querySelector('header').offsetHeight)-3;
   const surface=presenting?results:main;
   const needed=presenting?results.scrollHeight:main.offsetHeight;
   if(needed>room)surface.style.zoom=String(room/needed);
 });
}
window.addEventListener('resize',fitScreen);
document.addEventListener('fullscreenchange',fitScreen);
document.addEventListener('load',fitScreen,true);
window.addEventListener('beforeprint',()=>{
 document.querySelector('main').style.zoom='';
 document.querySelector('#results').style.zoom='';
});
window.addEventListener('afterprint',fitScreen);
new MutationObserver(changes=>{
 if(changes.some(c=>!c.target.closest('.reelStrip')))fitScreen();
}).observe(document.querySelector('main'),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
fitScreen();
