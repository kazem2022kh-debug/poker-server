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
  for (let i = deck.length - 
