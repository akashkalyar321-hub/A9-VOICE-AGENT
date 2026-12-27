A9 VOICE AGENT — SETUP GUIDE

1) ZIP extract karo.
2) Windows par Node.js LTS install hona chahiye: https://nodejs.org/
3) RUN_A9.bat double-click karo. Pehli dafa internet se packages download honge.
4) App mein Settings kholo. Gemini ya OpenRouter select karo, model aur apni API key do, phir TEST CONNECTION aur SAVE SETTINGS.
5) Home par START LISTENING dabao. Speech recognition tumhare Electron/Windows environment par depend karti hai; agar supported na ho to voice input kaam nahi karega. Provider test se API verify kar sakte ho.
6) EXE banane ke liye BUILD_EXE.bat chalao. Output release folder mein hoga.

GITHUB AUTO-UPDATE — IMPORTANT
GitHub backend/server ki zaroorat nahi. electron-updater public GitHub Releases API se release metadata/assets check karta hai.
Lekin is project mein package.json ke publish.owner ko apne GitHub username se replace karo aur publish.repo ko exact repository name se match karo.
Phir:
- GitHub par public repository banao.
- package.json version ko har release par barhao (misal 1.0.0 se 1.0.1).
- BUILD_EXE.bat se installer banao.
- Release ko electron-builder/electron-publish ya GitHub release publishing workflow se publish karo. Release assets mein installer ke saath latest.yml aur blockmap files honi chahiye.
- Installed app mein Updates page se check/download/install karo.
GitHub token kabhi app ke source code mein mat likho. Publishing ke waqt GH_TOKEN environment variable ya GitHub Actions secret use karo.
App ka update check sirf packaged/installed EXE mein chalega; npm start development mode mein update check disable hai.

LIMITATIONS / HONEST STATUS
- Yeh reconstructed, best-effort project scaffold hai; user ke TXT transcript ke snippets ko integrate karke missing project structure banayi gayi hai.
- Windows machine par actual EXE build/test is environment mein nahi ki gayi. BUILD_EXE.bat tumhare Windows PC par build karegi.
- Web Speech API Electron/Chromium build aur Windows speech services ke mutabiq unavailable ho sakti hai. Is surat mein voice input kaam nahi karega; is feature ko target Windows machine par verify karna hoga.
- PC tools filhal safe limited actions hain: system info, website open, approved folder choose, new .txt file create. Arbitrary CMD/PowerShell execution aur delete operation jaan-boojh kar include nahi.
- API key local app data mein store hoti hai; Windows safeStorage available ho to encrypted hoti hai.
- GitHub auto-update tabhi chalega jab owner/repo sahi ho aur release metadata/assets sahi publish hon.
