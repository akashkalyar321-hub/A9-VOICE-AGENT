const $ = id => document.getElementById(id);
let recognition = null, listening = false, currentFolder = "";
function showPage(page) {
  document.querySelectorAll(".page").forEach(x => x.classList.toggle("active", x.id === page));
  document.querySelectorAll(".nav").forEach(x => x.classList.toggle("active", x.dataset.page === page));
  $("title").textContent = ({home:"A9 AI CORE",settings:"AI SETTINGS",tools:"PC TOOLS",updates:"SYSTEM UPDATES"})[page];
}
document.querySelectorAll(".nav").forEach(b => b.addEventListener("click", () => showPage(b.dataset.page)));
async function init() {
  $("version").textContent = "Version " + await window.a9.version();
  const s = await window.a9.settings.get();
  $("provider").value = s.provider; $("model").value = s.model || "";
  $("language").value = s.language || "ur-PK";
  $("settingsMsg").textContent = s.hasKey ? "API key saved hai." : "API key abhi save nahi.";
  $("provider").addEventListener("change", () => $("model").value = $("provider").value === "gemini" ? "gemini-2.0-flash" : "openai/gpt-4o-mini");
}
function setStatus(s){ $("voiceStatus").textContent = s; }
function stopVoice(){ listening=false; try{recognition?.stop()}catch{}; setStatus("Microphone idle"); $("mic").disabled=false; }
async function handleSpeech(text) {
  $("transcript").textContent = text; $("answer").textContent = "A9 soch raha hai…"; setStatus("Thinking");
  try {
    const reply = await window.a9.ai.ask(text);
    if (!listening && $("voiceStatus").textContent === "Stopped") return;
    $("answer").textContent = reply;
    const cfg = await window.a9.settings.get();
    if (cfg.voiceEnabled !== false && "speechSynthesis" in window) {
      speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(reply);
      utter.lang = $("language").value;
      speechSynthesis.speak(utter);
    }
    setStatus("Response ready");
  } catch(e) { $("answer").textContent = e.message || String(e); setStatus("Error"); }
}
$("mic").addEventListener("click", () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { setStatus("Speech recognition is not available in this Electron build. Try supported Windows speech services or use settings/provider test."); return; }
  if (listening) return;
  recognition = new SR(); recognition.lang = $("language").value; recognition.interimResults = false; recognition.maxAlternatives = 1;
  recognition.onstart = () => { listening=true; setStatus("Listening… bolo"); $("mic").disabled=true; };
  recognition.onerror = e => { setStatus("Microphone error: " + e.error); stopVoice(); };
  recognition.onresult = e => handleSpeech(e.results[0][0].transcript);
  recognition.onend = () => { if(listening){ listening=false; $("mic").disabled=false; if($("voiceStatus").textContent==="Listening… bolo")setStatus("Listening stopped"); } };
  try { recognition.start(); } catch(e) { setStatus(e.message); }
});
$("stop").addEventListener("click", () => { stopVoice(); speechSynthesis?.cancel?.(); setStatus("Stopped"); });
$("save").addEventListener("click", async () => {
  try {
    const r=await window.a9.settings.save({provider:$("provider").value,model:$("model").value,key:$("key").value,language:$("language").value});
    $("key").value=""; $("settingsMsg").textContent=r.hasKey?"Settings save ho gayi.":"Settings save hui, lekin API key missing hai.";
  } catch(e){$("settingsMsg").textContent=e.message;}
});
$("test").addEventListener("click", async () => {
  $("settingsMsg").textContent="Connection test ho raha hai…";
  try {
    const data={provider:$("provider").value,model:$("model").value,key:$("key").value};
    const r=await window.a9.settings.test(data); $("key").value=""; $("settingsMsg").textContent="Success: "+r.reply;
  } catch(e){$("settingsMsg").textContent="Test failed: "+e.message;}
});
$("sysinfo").addEventListener("click", async()=>{$("sysout").textContent=JSON.stringify(await window.a9.tools.systemInfo(),null,2);});
$("openurl").addEventListener("click", async()=>{try{await window.a9.tools.openUrl($("url").value);$("toolsMsg").textContent="Website open ho gayi."}catch(e){$("toolsMsg").textContent=e.message}});
$("folder").addEventListener("click",async()=>{currentFolder=await window.a9.tools.chooseFolder();$("folderName").textContent=currentFolder||"No folder selected";});
$("createfile").addEventListener("click",async()=>{try{const p=await window.a9.tools.createTextFile({name:$("filename").value,content:$("filecontent").value});$("toolsMsg").textContent="File created: "+p;}catch(e){$("toolsMsg").textContent=e.message}});
$("checkUpdate").addEventListener("click",async()=>{ $("updateMsg").textContent="Checking…";try{const r=await window.a9.updates.check();$("updateMsg").textContent=r.message||"Update check complete."; }catch(e){$("updateMsg").textContent=e.message;}});
$("downloadUpdate").addEventListener("click",async()=>{try{await window.a9.updates.download();$("updateMsg").textContent="Download started…";}catch(e){$("updateMsg").textContent=e.message;}});
$("installUpdate").addEventListener("click",()=>window.a9.updates.install());
window.a9.updates.on("update:available",info=>{$("updateMsg").textContent="New version available: "+info.version;$("downloadUpdate").disabled=false;});
window.a9.updates.on("update:status",s=>{if(s==="current")$("updateMsg").textContent="App latest version par hai.";});
window.a9.updates.on("update:progress",p=>{$("progressBar").style.width=p.percent+"%";$("updateMsg").textContent="Downloading: "+Math.round(p.percent)+"%";});
window.a9.updates.on("update:downloaded",()=>{$("updateMsg").textContent="Update download ho gayi. Restart karke install karo.";$("installUpdate").disabled=false;});
window.a9.updates.on("update:error",e=>{$("updateMsg").textContent="Update error: "+e;});
init();