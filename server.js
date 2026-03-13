const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;

// Serve static files from public directory
app.use(express.static('public'));

// Game state
let players = [];
let deck = [];
let discardPile = [];
let currentPlayerIndex = 0;
let direction = 1; // 1 for clockwise, -1 for counterclockwise
let gameStarted = false;
let playerReadyCount = 0;

// Card colors and types
const COLORS = ['red', 'blue', 'green', 'yellow'];
const TYPES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];
const WILD_TYPES = ['wild', 'wildDraw4'];

// Create deck
function createDeck() {
    deck = [];
    // Number cards, skip, reverse, draw2 for each color
    COLORS.forEach(color => {
        TYPES.forEach(type => {
            deck.push({ color, type, value: type });
            if (type !== '0') { // Two of each except 0
                deck.push({ color, type, value: type });
            }
        });
    });
    // Wild cards
    for (let i = 0; i < 4; i++) {
        deck.push({ color: 'wild', type: 'wild', value: 'wild' });
        deck.push({ color: 'wild', type: 'wildDraw4', value: 'wildDraw4' });
    }
}

// Shuffle deck
function shuffleDeck() {
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
}

// Deal cards to players
function dealCards() {
    players.forEach(player => {
        player.hand = [];
        for (let i = 0; i < 7; i++) {
            player.hand.push(deck.pop());
        }
    });
}

// Start game
function startGame() {
    createDeck();
    shuffleDeck();
    dealCards();

    // Place first card on discard pile, ensuring it's not wildDraw4
    let startingCard;
    do {
        startingCard = deck.pop();
    } while (startingCard.type === 'wildDraw4');

    discardPile.push(startingCard);
    currentPlayerIndex = 0;
    direction = 1;

    // Handle special starting cards
    if (startingCard.type === 'draw2') {
        // Starting player draws 2 cards and skips turn
        for (let i = 0; i < 2; i++) {
            if (deck.length > 0) {
                players[currentPlayerIndex].hand.push(deck.pop());
            }
        }
        io.to(players[currentPlayerIndex].id).emit('drawCards', 2);
        io.to(players[currentPlayerIndex].id).emit('yourHand', players[currentPlayerIndex].hand);
        // Skip to next player
        currentPlayerIndex = (currentPlayerIndex + direction + players.length) % players.length;
    } else if (startingCard.type === 'reverse') {
        direction *= -1;
        if (players.length === 2) {
            // In 2-player game, reverse acts like skip
            currentPlayerIndex = (currentPlayerIndex + direction + players.length) % players.length;
        }
    } else if (startingCard.color === 'wild') {
        // Starting player chooses color
        io.to(players[currentPlayerIndex].id).emit('chooseStartingColor');
        // Game will start after color is chosen
        return;
    }

    gameStarted = true;

    // Notify all players
    io.emit('gameStarted', {
        players: players.map(p => ({ id: p.id, name: p.name, handCount: p.hand.length })),
        discardTop: discardPile[discardPile.length - 1],
        currentPlayer: players[currentPlayerIndex].id
    });

    // Send private hand info
    players.forEach(player => {
        io.to(player.id).emit('yourHand', player.hand);
    });
}

// Check if player can play card
function canPlayCard(card, topCard) {
    return card.color === topCard.color ||
           card.type === topCard.type ||
           card.color === 'wild';
}

// Handle card effects
function handleCardEffect(card, playerIndex) {
    const nextPlayerIndex = (currentPlayerIndex + direction + players.length) % players.length;

    switch (card.type) {
        case 'skip':
            currentPlayerIndex = (currentPlayerIndex + direction * 2 + players.length) % players.length;
            break;
        case 'reverse':
            direction *= -1;
            if (players.length === 2) {
                currentPlayerIndex = nextPlayerIndex; // Skip next player in 2-player game
            }
            break;
        case 'draw2':
            // Next player draws 2 cards
            for (let i = 0; i < 2; i++) {
                if (deck.length > 0) {
                    players[nextPlayerIndex].hand.push(deck.pop());
                }
            }
            io.to(players[nextPlayerIndex].id).emit('drawCards', 2);
            io.to(players[nextPlayerIndex].id).emit('yourHand', players[nextPlayerIndex].hand);
            currentPlayerIndex = (currentPlayerIndex + direction * 2 + players.length) % players.length;
            break;
        case 'wildDraw4':
            // Next player draws 4 cards
            for (let i = 0; i < 4; i++) {
                if (deck.length > 0) {
                    players[nextPlayerIndex].hand.push(deck.pop());
                }
            }
            io.to(players[nextPlayerIndex].id).emit('drawCards', 4);
            io.to(players[nextPlayerIndex].id).emit('yourHand', players[nextPlayerIndex].hand);
            currentPlayerIndex = (currentPlayerIndex + direction * 2 + players.length) % players.length;
            break;
        default:
            currentPlayerIndex = (currentPlayerIndex + direction + players.length) % players.length;
    }
}

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Player joins
    socket.on('join', (playerName) => {
        if (players.length < 4 && !gameStarted) {
            const player = {
                id: socket.id,
                name: playerName,
                hand: [],
                ready: false
            };
            players.push(player);

            socket.emit('joined', { playerId: socket.id, players: players.map(p => ({ name: p.name, ready: p.ready })) });
            socket.broadcast.emit('playerJoined', { name: playerName, players: players.map(p => ({ name: p.name, ready: p.ready })) });

            console.log(`${playerName} joined. Total players: ${players.length}`);
        } else {
            socket.emit('gameFull');
        }
    });

    // Player ready
    socket.on('ready', () => {
        const player = players.find(p => p.id === socket.id);
        if (player && !player.ready) {
            player.ready = true;
            playerReadyCount++;

            io.emit('playerReady', { name: player.name, players: players.map(p => ({ name: p.name, ready: p.ready })) });

            // Start game if at least 2 players are ready
            if (playerReadyCount >= 2 && players.length >= 2) {
                startGame();
            }
        }
    });

    // Player leaves
    socket.on('leave', () => {
        const index = players.findIndex(p => p.id === socket.id);
        if (index !== -1 && !gameStarted) {
            const player = players.splice(index, 1)[0];
            playerReadyCount = Math.max(0, playerReadyCount - (player.ready ? 1 : 0));
            io.emit('playerLeft', { name: player.name, players: players.map(p => ({ name: p.name, ready: p.ready })) });
            console.log(`${player.name} left. Total players: ${players.length}`);
        }
    });

    // Starting color chosen
    socket.on('startingColorChosen', (color) => {
        if (currentPlayerIndex >= players.length) {
            socket.emit('invalidMove', 'Game state error');
            return;
        }
        const player = players.find(p => p.id === socket.id);
        if (player && !gameStarted && players[currentPlayerIndex].id === socket.id) {
            discardPile[discardPile.length - 1].color = color;
            gameStarted = true;

            // Notify all players
            io.emit('gameStarted', {
                players: players.map(p => ({ id: p.id, name: p.name, handCount: p.hand.length })),
                discardTop: discardPile[discardPile.length - 1],
                currentPlayer: players[currentPlayerIndex].id
            });

            // Send private hand info
            players.forEach(p => {
                io.to(p.id).emit('yourHand', p.hand);
            });
        }
    });

    // Play card
    socket.on('playCard', (cardIndex, chosenColor) => {
        const player = players.find(p => p.id === socket.id);
        if (!player || !gameStarted || players[currentPlayerIndex].id !== socket.id) {
            socket.emit('invalidMove', 'Not your turn');
            return;
        }

        const card = player.hand[cardIndex];
        const topCard = discardPile[discardPile.length - 1];

        if (!canPlayCard(card, topCard)) {
            socket.emit('invalidMove', 'Cannot play this card');
            return;
        }

        // Remove card from hand
        player.hand.splice(cardIndex, 1);

        // Handle wild card color choice
        if (card.color === 'wild') {
            card.color = chosenColor;
        }

        // Add to discard pile
        discardPile.push(card);

        // Handle card effects
        handleCardEffect(card, currentPlayerIndex);

        // Check for winner
        if (player.hand.length === 0) {
            io.emit('gameOver', { winner: player.name });
            gameStarted = false;
            return;
        }

        // Notify all players of the move
        console.log('currentPlayerIndex', currentPlayerIndex);
        io.emit('cardPlayed', {
            player: player.name,
            card: card,
            players: players.map(p => ({ id: p.id, name: p.name, handCount: p.hand.length })),
            discardTop: discardPile[discardPile.length - 1],
            currentPlayer: players[currentPlayerIndex].id,
            direction: direction
        });

        // Send updated hand to player
        io.to(socket.id).emit('yourHand', player.hand);
    });

    // Draw card
    socket.on('drawCard', () => {
        const player = players.find(p => p.id === socket.id);
        if (!player || !gameStarted || players[currentPlayerIndex].id !== socket.id) {
            socket.emit('invalidMove', 'Not your turn');
            return;
        }

        if (deck.length === 0) {
            // Reshuffle discard pile if deck is empty
            const topCard = discardPile.pop();
            deck = [...discardPile];
            shuffleDeck();
            discardPile = [topCard];
        }

        const drawnCard = deck.pop();
        player.hand.push(drawnCard);

        // Move to next player
        currentPlayerIndex = (currentPlayerIndex + direction + players.length) % players.length;

        io.emit('cardDrawn', {
            player: player.name,
            players: players.map(p => ({ id: p.id, name: p.name, handCount: p.hand.length })),
            currentPlayer: players[currentPlayerIndex].id
        });

        // Send updated hand to player
        io.to(socket.id).emit('yourHand', player.hand);
    });

    // Disconnect
    socket.on('disconnect', () => {
        const index = players.findIndex(p => p.id === socket.id);
        if (index !== -1) {
            const player = players.splice(index, 1)[0];
            playerReadyCount = Math.max(0, playerReadyCount - (player.ready ? 1 : 0));

            if (gameStarted) {
                // End game if player disconnects during game
                io.emit('playerDisconnected', { name: player.name });
                gameStarted = false;
                players = [];
                playerReadyCount = 0;
            } else {
                io.emit('playerLeft', { name: player.name, players: players.map(p => ({ name: p.name, ready: p.ready })) });
            }

            console.log(`${player.name} disconnected. Total players: ${players.length}`);
        }
    });
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});