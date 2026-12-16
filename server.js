const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

app.get('/', (req, res) => {
  res.send('My Poker Club Multiplayer Server is Running!');
});

let waitingPlayer = null;
const rooms = {};

const suits = [
  { sym: '&spades;', code: 'S', red: false },
  { sym: '&hearts;', code: 'H', red: true },
  { sym: '&diams;', code: 'D', red: true },
  { sym: '&clubs;', code: 'C', red: false }
];
const ranks = [
  { val: 2, label: '2' }, { val: 3, label: '3' }, { val: 4, label: '4' },
  { val: 5, label: '5' }, { val: 6, label: '6' }, { val: 7, label: '7' },
  { val: 8, label: '8' }, { val: 9, label: '9' }, { val: 10, label: '10' },
  { val: 11, label: 'J' }, { val: 12, label: 'Q' }, { val: 13, label: 'K' },
  { val: 14, label: 'A' }
];

function createDeck() {
  const deck = [];
  for (let s of suits) for (let r of ranks) deck.push({ val: r.val, label: r.label, sym: s.sym, code: s.code, red: s.red });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

io.on('connection', (socket) => {
  socket.on('findMatch', (playerData) => {
    const name = (playerData && playerData.name) ? playerData.name : 'لاعب';
    if (waitingPlayer && waitingPlayer.id !== socket.id) {
      const roomId = 'room_' + waitingPlayer.id + '_' + socket.id;
      const deck = createDeck();
      const p1Hand = [deck.pop(), deck.pop()];
      const p2Hand = [deck.pop(), deck.pop()];
      const fullBoard = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];

      rooms[roomId] = {
        id: roomId,
        players: [
          { id: waitingPlayer.id, name: waitingPlayer.name, hand: p1Hand, acted: false },
          { id: socket.id, name: name, hand: p2Hand, acted: false }
        ],
        fullBoard,
        stage: 1,
        pot: 200
      };

      waitingPlayer.socket.join(roomId);
      socket.join(roomId);

      io.to(waitingPlayer.id).emit('matchStart', {
        roomId,
        opponentName: name,
        myHand: p1Hand,
        pot: 200
      });

      io.to(socket.id).emit('matchStart', {
        roomId,
        opponentName: waitingPlayer.name,
        myHand: p2Hand,
        pot: 200
      });

      waitingPlayer = null;
    } else {
      waitingPlayer = { id: socket.id, name, socket };
      socket.emit('waiting', { msg: 'بانتظار دخول لاعب حقيقي آخر...' });
    }
  });

  socket.on('playerMove', ({ roomId, action, bet }) => {
    const room = rooms[roomId];
    if (!room) return;

    const pIndex = room.players.findIndex(p => p.id === socket.id);
    if (pIndex === -1) return;
    const opp = room.players[1 - pIndex];

    if (action === 'fold') {
      io.to(opp.id).emit('opponentFolded', { pot: room.pot });
      delete rooms[roomId];
      return;
    }

    room.players[pIndex].acted = true;
    room.pot += bet;

    if (room.players[0].acted && room.players[1].acted) {
      room.players[0].acted = false;
      room.players[1].acted = false;
      room.stage++;

      let visibleBoard = [];
      if (room.stage === 2) visibleBoard = room.fullBoard.slice(0, 3);
      else if (room.stage === 3) visibleBoard = room.fullBoard.slice(0, 4);
      else if (room.stage === 4) visibleBoard = room.fullBoard.slice(0, 5);

      if (room.stage <= 4) {
        io.to(roomId).emit('nextStage', {
          stage: room.stage,
          board: visibleBoard,
          pot: room.pot
        });
      } else {
        io.to(room.players[0].id).emit('showdown', {
          board: room.fullBoard,
          oppHand: room.players[1].hand,
          pot: room.pot
        });
        io.to(room.players[1].id).emit('showdown', {
          board: room.fullBoard,
          oppHand: room.players[0].hand,
          pot: room.pot
        });
        delete rooms[roomId];
      }
    } else {
      io.to(opp.id).emit('opponentActed', { bet, pot: room.pot });
    }
  });

  socket.on('disconnect', () => {
    if (waitingPlayer && waitingPlayer.id === socket.id) {
      waitingPlayer = null;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Poker Server running on port ' + PORT));
