# 🎬 HomeFlix — Self-Hosted Netflix-Style Home Media Server

HomeFlix is a Netflix-style web interface powered by a FastAPI backend that lets you turn your PC into a simple home media server.

You can upload, browse, stream, and delete your videos from any PC on your home network.

It is designed for LOCAL LAN / home Wi‑Fi use — lightweight, no database, easy to run.

---

# ✨ Features

- 🎥 Upload videos from browser
- ▶️ Stream videos in browser
- 🧭 Netflix-style UI
- 📂 Tabs: Home / Movies / Series / My List
- 📺 Series auto-detection (S01E01, 1x02 patterns)
- 🧠 Automatic show grouping
- ⭐ Favorites list (My List)
- 🗑️ Delete from UI
- 🏠 Access from other PCs in your home
- ⚡ No database required

---

# 🧱 Project Structure

homevault/
 ├── server.py
 ├── data/              # uploaded files stored here
 └── public/
     ├── index.html
     ├── styles.css
     └── app.js

---

# 🧰 Requirements

System:
- Python 3.10+
- pip
- Modern browser (Chrome / Edge / Firefox)

Python packages:
- fastapi
- uvicorn
- python-multipart

Install:

python -m pip install fastapi uvicorn python-multipart

---

# 🚀 Full Setup — Step by Step (Windows)

STEP 1 — Install Python

Download from:
https://python.org

During installation:
✔ Check "Add Python to PATH"

Verify:

python --version

---

STEP 2 — Get the Project

Clone:

git clone YOUR_REPO_URL
cd homevault

Or download ZIP and extract.

---

STEP 3 — Verify Folder Layout

You must have:

homevault/
  server.py
  data/
  public/

If data/ is missing, create it.

---

STEP 4 — Install Dependencies

Inside the project folder:

python -m pip install fastapi uvicorn python-multipart

---

STEP 5 — Run the Server

From the folder that contains server.py:

python -m uvicorn server:app --host 0.0.0.0 --port 8080

You should see:

Uvicorn running on http://0.0.0.0:8080

IMPORTANT:
0.0.0.0 is NOT opened in browser — it is only a listen address.

---

# 🌐 Open the Website

On the server PC:

http://localhost:8080

From another PC on same network:

1. Find server IP:

ipconfig

Look for IPv4 Address, example:

192.168.0.8

2. Open:

http://192.168.0.8:8080

---

# 🔥 Windows Firewall Rule (If Other PCs Cannot Connect)

Run PowerShell as Administrator:

netsh advfirewall firewall add rule name="HomeFlix 8080" dir=in action=allow protocol=TCP localport=8080

---

# ⬆️ Upload Videos

1. Open site
2. Click Upload
3. Select files
4. Wait for upload complete
5. Click card → Play

Files are stored in:

data/

---

# ▶️ Supported Video Formats

Best browser support:

✔ MP4 (H.264 + AAC)

Often NOT supported:

✖ MKV
✖ HEVC / H.265
✖ Some AVI codecs

If playback fails → convert to MP4.

---

# 🎬 Movies vs Series Detection

Movies = filenames WITHOUT episode patterns.

Examples:
Inception.mp4
Dune Part Two.mp4

Series = filenames WITH patterns:

S01E01
1x02
Season 1 Episode 2

Examples:

Breaking.Bad.S01E01.mp4
The.Office.1x02.mp4

Series tab groups episodes automatically.

---

# ⭐ My List

Click + on a card to save to My List.

Stored in browser localStorage.

---

# 🗑️ Delete Videos

Delete button removes file from disk.

IMPORTANT (Windows):
A file cannot be deleted while being streamed.

If delete fails:

1. Stop playback
2. Close player modal
3. Stop playback on other PCs
4. Try again

Find locking process:

Win+R → resmon → CPU → search filename

---

# 🔌 API Endpoints

Upload:
POST /api/upload

List:
GET /api/files

Stream:
GET /media/{name}

Delete:
DELETE /api/files/{name}

---

# 🧪 Troubleshooting

Cannot open from another PC:
- Check server runs locally
- Check IP address
- Check firewall rule
- Same network (not guest WiFi)

ERR_ADDRESS_INVALID on 0.0.0.0:
Use localhost or LAN IP instead.

Video uploads but won't play:
Codec issue — convert to MP4.

Import error "server":
Run uvicorn from folder containing server.py.

---

# 🐧 Linux / macOS

python3 -m pip install fastapi uvicorn python-multipart
python3 -m uvicorn server:app --host 0.0.0.0 --port 8080

---

# 📦 GitHub Notes

Recommended .gitignore:

data/
__pycache__/
*.pyc
.venv/
venv/

Do NOT commit media files.

---

# 🔐 Security Warning

This app has:

NO login
NO permissions
NO HTTPS

Anyone on your LAN can upload/delete files.

Before internet exposure add:
- authentication
- HTTPS
- access control

---

# 🛠️ Future Ideas

- Login system
- Admin roles
- Trash bin restore
- Video thumbnails
- Posters
- Season pages
- Mobile UI polish
- Secure remote access

---

# 📄 License

Choose:
MIT License (recommended)
or keep repo private for home use

