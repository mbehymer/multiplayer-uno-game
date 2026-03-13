# Multiplayer Uno Game

A real-time multiplayer Uno card game built with Node.js, Express, and Socket.IO. Supports up to 4 players with full Uno rules implementation.

## Features

- **Real-time multiplayer**: Up to 4 players can join and play simultaneously
- **WebSocket communication**: Instant game state updates using Socket.IO
- **Full Uno rules**: Including special cards (Skip, Reverse, Draw Two, Wild, Wild Draw Four)
- **Lobby system**: Players can join and mark themselves ready before starting
- **Responsive design**: Works on desktop and mobile browsers
- **Server-side validation**: Prevents cheating with server-side rule enforcement

## Prerequisites

- Node.js (v14 or higher)
- npm

## Installation

1. Clone the repository:
   ```bash
   git clone <your-repo-url>
   cd Uno
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

## Running the Game

1. Start the server:
   ```bash
   node server.js
   ```

2. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

3. Open multiple browser tabs/windows to simulate multiple players (up to 4)

## How to Play

1. **Join the Game**: Enter your name and click "Join Game"
2. **Ready Up**: Click "Ready" when all players have joined
3. **Game Start**: Game begins automatically when at least 2 players are ready
4. **Play Cards**: Click on cards in your hand to play them
5. **Special Cards**:
   - **Skip**: Next player loses their turn
   - **Reverse**: Reverses the direction of play
   - **Draw Two**: Next player draws 2 cards and loses their turn
   - **Wild**: Change the color to any suit
   - **Wild Draw Four**: Change color and next player draws 4 cards
6. **Winning**: First player to get rid of all their cards wins!

## Game Rules

- Players take turns playing cards that match either the color or number/value of the top card on the discard pile
- If you can't play a card, you must draw from the deck
- Special action cards have immediate effects when played
- The game continues until one player has no cards left

## Project Structure

```
Uno/
├── server.js          # Main server file with game logic
├── package.json       # Dependencies and scripts
├── .gitignore         # Git ignore file
└── public/
    ├── index.html     # Main game interface
    ├── styles.css     # Game styling
    └── client.js      # Client-side game logic
```

## Technologies Used

- **Backend**: Node.js, Express.js, Socket.IO
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Real-time Communication**: WebSockets via Socket.IO

## Contributing

Feel free to submit issues and enhancement requests!

## License

This project is open source and available under the [MIT License](LICENSE).