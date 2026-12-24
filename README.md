# CipherID — 5-Digit Unique ID MERN Chat Application

A real-time MERN Stack chat application where users sign up or log in without sharing phone numbers, receive a unique 5-digit ID (e.g. `48291`), and click **Connect** to enter anyone's 5-digit ID and message them privately in real time.

## Tech Stack

- **MongoDB + Mongoose**: Stores users (with unique 5-digit IDs), 1-on-1 conversations, and messages
- **Express.js**: REST APIs for authentication, connecting by 5-digit ID, and loading chat history
- **React + Vite**: Responsive dark chat UI with per-tab session isolation for easy multi-user testing
- **Node.js + Socket.IO**: Real-time messaging, live online presence, typing indicators, and read receipts

## Local Development

From `F:\UniqueID-Chat-MERN`:

```bash
npm run dev
```

This starts both the backend (`http://localhost:5000`) and frontend (`http://localhost:5173`).

## Free Cloud Hosting Guide (Zero Local System Needed)

### 1. Database — MongoDB Atlas (Free Forever M0)
1. Create a free account at [MongoDB Atlas](https://www.mongodb.com/atlas) and deploy an **M0 Free** cluster.
2. Create a database user (username + password) under **Database Access**.
3. Under **Network Access**, allow access from anywhere (`0.0.0.0/0`) so cloud servers can connect.
4. Copy the connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/uniqueid_chat?retryWrites=true&w=majority`).

### 2. Backend + Frontend (1-Click Single URL on Render — Free)
This repository includes [`render.yaml`](./render.yaml) which deploys **both** the Express + Socket.IO backend and built React frontend together on one free HTTPS URL:
1. Push this repo to GitHub.
2. On [Render](https://render.com), click **New + -> Blueprint** and select your GitHub repo.
3. Paste your MongoDB Atlas connection string into **`MONGO_URI`**.
4. Deploy! Render builds `client` + `server` via `npm run render:build` and starts everything via `npm run render:start`.

### 3. Optional Split Frontend on Vercel (Free)
If you want the React frontend hosted on Vercel while keeping the Socket.IO backend on Render:
- Deploy `client/` on Vercel (`Root Directory: client`, `Framework: Vite`) and set environment variable `VITE_API_URL=https://your-render-service.onrender.com`.
- On Render backend, set `CLIENT_ORIGIN=https://your-vercel-app.vercel.app` and `SERVE_CLIENT=false`.
