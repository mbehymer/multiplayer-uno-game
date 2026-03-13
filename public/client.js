const socket = io();

// UI elements
const lobbyScreen = document.getElementById('lobby');
const gameScreen = document.getElementById('game');
const gameOverScreen = document.getElementById('game-over');

const joinBtn = document.getElementById('join-btn');
const playerNameInput = document.getElementById('player-name');
const readyBtn = document.getElementById('ready-btn');
const playersList = document.getElementById('players');
const statusText = document.getElementById('status');

const currentPlayerText = document.getElementById('current-player');
const directionIndicator = document.getElementById('direction-indicator');
const discardColor = document.getElementById('discard-color');
const discardValue = document.getElementById('discard-value');
const handCards = document.getElementById('hand-cards');
const otherPlayersDiv = document.getElementById('other-players');

const drawBtn = document.getElementById('draw-btn');
const unoBtn = document.getElementById('uno-btn');
const colorSelection = document.getElementById('color-selection');
let selectedCardIndex = null;
let isChoosingStartingColor = false;

const winnerMessage = document.getElementById('winner-message');
const playAgainBtn = document.getElementById('play-again-btn');

// helper to create card element
function createCardElement(card, index) {
    const div = document.createElement('div');
    div.classList.add('card');
    if (card.color) {
        div.classList.add(card.color);
    }
    div.dataset.index = index;

    const colorSpan = document.createElement('span');
    colorSpan.classList.add('color');
    colorSpan.textContent = card.color;

    const valueSpan = document.createElement('span');
    valueSpan.classList.add('value');
    valueSpan.textContent = card.value;

    div.appendChild(colorSpan);
    div.appendChild(valueSpan);

    div.addEventListener('click', () => {
        if (selectedCardIndex !== null) return; // already selecting
        selectedCardIndex = index;
        if (card.color === 'wild') {
            // ask for color
            colorSelection.classList.remove('hidden');
        } else {
            socket.emit('playCard', index, null);
        }
    });

    return div;
}

function renderHand(cards) {
    handCards.innerHTML = '';
    cards.forEach((card, idx) => {
        handCards.appendChild(createCardElement(card, idx));
    });
    // enable UNO button when 1 card left
    unoBtn.disabled = cards.length !== 1;
}

function renderPlayers(players) {
    playersList.innerHTML = '';
    players.forEach(p => {
        const li = document.createElement('li');
        li.textContent = `${p.name} ${p.ready ? '✅' : ''}`;
        playersList.appendChild(li);
    });
}

function updateGameInfo(data) {
    currentPlayerText.textContent = `Current: ${data.currentPlayer} (${data.currentPlayer === socket.id || data.currentPlayerId === socket.id ? 'You' : data.players.find(p => p.id === data.currentPlayer)?.name || 'Unknown'})`;
    console.log('data', data);
    console.log('socket', socket);
    directionIndicator.textContent = data.direction === 1 ? '→' : '←';
    // update discard card display and apply color class
    discardColor.textContent = data.discardTop.color;
    discardValue.textContent = data.discardTop.value;
    const discardCardDiv = document.getElementById('discard-card');
    discardCardDiv.className = 'card'; // reset classes
    if (data.discardTop.color) {
        discardCardDiv.classList.add(data.discardTop.color);
    }

    // show other players hand counts
    otherPlayersDiv.innerHTML = '';
    data.players.forEach(p => {
        if (p.id === socket.id) return;
        const div = document.createElement('div');
        div.textContent = `${p.name}: ${p.handCount}`;
        otherPlayersDiv.appendChild(div);
    });
}

// socket event handlers
socket.on('joined', (data) => {
    renderPlayers(data.players);
    statusText.textContent = 'Joined lobby. Waiting for others...';
    readyBtn.disabled = false;
    // Change join button to leave button
    joinBtn.textContent = 'Leave Game';
    joinBtn.removeEventListener('click', joinHandler); // Remove old handler
    joinBtn.addEventListener('click', leaveHandler); // Add new handler
    // Disable name input
    playerNameInput.disabled = true;
});

socket.on('playerJoined', (data) => {
    renderPlayers(data.players);
});

socket.on('playerReady', (data) => {
    renderPlayers(data.players);
    statusText.textContent = 'Players getting ready...';
});

socket.on('chooseStartingColor', () => {
    isChoosingStartingColor = true;
    colorSelection.classList.remove('hidden');
});

socket.on('gameStarted', (data) => {
    lobbyScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    updateGameInfo(data);
    isChoosingStartingColor = false;
});

socket.on('yourHand', (hand) => {
    renderHand(hand);
});

socket.on('cardPlayed', (data) => {
    updateGameInfo(data);
    // clear selection state
    selectedCardIndex = null;
});

socket.on('drawCards', (count) => {
    alert(`You drew ${count} cards`);
});

socket.on('cardDrawn', (data) => {
    updateGameInfo(data);
});

socket.on('invalidMove', (msg) => {
    alert(msg);
    selectedCardIndex = null;
});

socket.on('gameOver', (data) => {
    gameScreen.classList.add('hidden');
    gameOverScreen.classList.remove('hidden');
    winnerMessage.textContent = `${data.winner} wins!`;
});

socket.on('playerDisconnected', (data) => {
    alert(`${data.name} disconnected. Game ended.`);
    window.location.reload();
});

socket.on('playerLeft', (data) => {
    renderPlayers(data.players);
});

socket.on('gameFull', () => {
    alert('Game is full, try again later.');
});

// UI event listeners
function joinHandler() {
    const name = playerNameInput.value.trim();
    if (name) {
        socket.emit('join', name);
    }
}

function leaveHandler() {
    socket.emit('leave');
    // Reset UI
    joinBtn.textContent = 'Join Game';
    joinBtn.removeEventListener('click', leaveHandler);
    joinBtn.addEventListener('click', joinHandler);
    playerNameInput.disabled = false;
    readyBtn.disabled = true;
    statusText.textContent = 'Waiting to join...';
    playersList.innerHTML = '';
}

joinBtn.addEventListener('click', joinHandler);

readyBtn.addEventListener('click', () => {
    socket.emit('ready');
    readyBtn.disabled = true;
    statusText.textContent = 'Ready! Waiting for others...';
});

drawBtn.addEventListener('click', () => {
    socket.emit('drawCard');
});

unoBtn.addEventListener('click', () => {
    socket.emit('sayUno');
});

colorSelection.querySelectorAll('.color-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const color = btn.dataset.color;
        if (isChoosingStartingColor) {
            socket.emit('startingColorChosen', color);
        } else if (selectedCardIndex !== null) {
            socket.emit('playCard', selectedCardIndex, color);
        }
        colorSelection.classList.add('hidden');
        selectedCardIndex = null;
    });
});

playAgainBtn.addEventListener('click', () => {
    window.location.reload();
});