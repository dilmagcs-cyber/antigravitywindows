# Chat Feature

The chat feature allows users on the local network to chat in real-time.

## Features
- **Registration**: Enter your name and a room name to join.
- **Unique ID**: A unique ID is generated for each session.
- **Real-time Chat**: Messages are delivered instantly via Socket.io.
- **Persistence**: Chat history is saved to JSON files in the `chats/` directory (one file per room).

## Usage
1. Click the **Chat** icon on the desktop.
2. Enter your **Name** and **Room Name** (e.g., "General").
3. Click **Start Chatting**.
4. Share the Room Name with others on your local network to chat with them.

## Technical Details
- **Frontend**: React + socket.io-client
- **Backend**: Node.js + Express + socket.io
- **Storage**: JSON files in `chats/` folder.

## Note
If you just added this feature, please **restart the development server** (`npm run dev:all`) to ensure the backend picks up the new Socket.io configuration.
