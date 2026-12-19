# Enable online multiplayer

The game supports rooms with **exactly five race seats**. Human players occupy seats first; the remaining seats are filled with AI bots. Examples: 1 human + 4 bots, 2 humans + 3 bots, 3 humans + 2 bots, and so on.

## 1. Create a Supabase project

1. Create a free project at https://supabase.com/dashboard.
2. Open **Project Settings → API** (or **Data API**) and copy:
   - Project URL
   - anon / publishable key
3. In the repository, open `supabase-config.js`.
4. Replace `YOUR_PROJECT_ID` and `YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY` with those values.
5. Commit the updated file.

Only the anon/publishable key belongs in browser code. **Never use a service_role or secret key.**

## 2. Realtime

The multiplayer lobby uses Supabase Realtime Presence and Broadcast channels; it does not need a database table or SQL migration. Ensure Realtime is enabled for your Supabase project.

## 3. Play

1. Open the deployed game and select **Multiplayer lobby**.
2. Enter a display name and click **Create room**.
3. Share the six-character room code with up to four other people.
4. Friends enter the code and click **Join room**.
5. The host clicks **Start match**. Empty seats are filled with bots.

Rooms are temporary Realtime channels. If everyone disconnects, create a new room.

## Current implementation notes

- A room has a maximum of five connected human players.
- Bots fill the remaining seats.
- Live human-player WPM and progress are broadcast to the lobby.
- This is a browser-only prototype: it does not yet include accounts, persistent match history, anti-cheat validation, or authoritative server-side race scoring.
