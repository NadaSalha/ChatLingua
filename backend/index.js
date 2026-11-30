const app = require('./app');
const port = app.get('port');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { app: appConfig } = require('./config');
const connection = require('./src/database/connection');
const { profileRoom } = require('./common/socketRooms');

const server = http.createServer(app);

// Browsers send Origin as scheme://host[:port] with no trailing slash, so
// normalize entries like "http://localhost:3000/" to that form.
const toOrigin = (value) => {
  try {
    return new URL(value).origin;
  } catch {
    return value;
  }
};

const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map(toOrigin);

const isLoopbackHost = (hostname) =>
  hostname === 'localhost' ||
  /^127(?:\.\d{1,3}){3}$/.test(hostname) ||
  hostname === '[::1]';

// Allowed: configured CLIENT_URL origins and same-origin pages (production
// serves the frontend from this server). Without CLIENT_URL, local dev
// origins are also allowed outside production. Requests without an Origin
// header come from non-browser clients and still need the auth cookie.
const isAllowedOrigin = (origin, host) => {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const { host: originHost, hostname } = new URL(origin);
    if (originHost === host) return true;
    return (
      allowedOrigins.length === 0 &&
      process.env.NODE_ENV !== 'production' &&
      isLoopbackHost(hostname)
    );
  } catch {
    return false;
  }
};

const io = new Server(server, {
  cors: {
    // CORS headers only matter for cross-origin polling; enforcement for both
    // polling and websocket handshakes happens in allowRequest below.
    origin: allowedOrigins.length ? allowedOrigins : false,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  allowRequest: (req, callback) => {
    const allowed = isAllowedOrigin(req.headers.origin, req.headers.host);
    if (!allowed) {
      console.warn(`Socket.IO connection rejected for origin ${req.headers.origin}`);
    }
    callback(null, allowed);
  },
});
app.set('io', io);

io.use((socket, next) => {
  const tokenCookie = socket.handshake.headers.cookie
    ?.split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith('token='));
  if (!tokenCookie) return next(new Error('Unauthorized'));

  jwt.verify(
    decodeURIComponent(tokenCookie.slice('token='.length)),
    appConfig.jwtSecret,
    async (error, user) => {
      if (error) return next(new Error('Unauthorized'));
      try {
        const { rows } = await connection.query(
          'SELECT id FROM profiles WHERE user_id=$1',
          [user.id],
        );
        if (!rows[0]) return next(new Error('Profile required'));
        socket.data.user = user;
        socket.data.profileId = rows[0].id;
        next();
      } catch (dbError) {
        next(dbError);
      }
    },
  );
});

const isChatMember = async (chatId, profileId) => {
  const { rows } = await connection.query(
    'SELECT EXISTS(SELECT 1 FROM chat_profiles WHERE chat_id=$1 AND profile_id=$2) AS is_member',
    [chatId, profileId],
  );
  return rows[0].is_member;
};

io.on('connection', (socket) => {
  // profileId comes from the verified auth cookie, never from the client.
  socket.join(profileRoom(socket.data.profileId));

  socket.on('UserJoin', async (_username, chatId) => {
    const numericChatId = Number(chatId);
    if (!Number.isSafeInteger(numericChatId) || numericChatId < 1) return;
    try {
      if (!(await isChatMember(numericChatId, socket.data.profileId))) return;
      const room = String(numericChatId);
      socket.join(room);
      io.to(room).emit('UserJoined', { username: socket.data.user.username });
    } catch (error) {
      console.error('Socket chat membership check failed', error.message);
    }
  });

  socket.on('sendMessage', async ({ messageId, chat_id } = {}) => {
    const numericMessageId = Number(messageId);
    const numericChatId = Number(chat_id);
    if (
      !Number.isSafeInteger(numericMessageId) ||
      numericMessageId < 1 ||
      !Number.isSafeInteger(numericChatId) ||
      numericChatId < 1
    )
      return;
    try {
      if (!socket.rooms.has(String(numericChatId))) return;
      const { rows } = await connection.query(
        `SELECT m.id AS "messageId", m.chat_id, m.content, m.sender_id,
                m.receiver_id, m.created_at, p.image AS sender_image,
                u.username AS sender_username
         FROM messages m
         INNER JOIN profiles p ON p.id=m.sender_id
         INNER JOIN users u ON u.id=p.user_id
         WHERE m.id=$1 AND m.chat_id=$2 AND m.sender_id=$3`,
        [numericMessageId, numericChatId, socket.data.profileId],
      );
      if (!rows[0]) return;
      // Chat room for whoever has the chat open, plus both participants'
      // profile rooms so their chat lists update (last message, unread badge)
      // even when the chat isn't open. Socket.IO delivers once per socket
      // even if it is in several of these rooms.
      io.to(String(numericChatId))
        .to(profileRoom(rows[0].sender_id))
        .to(profileRoom(rows[0].receiver_id))
        .emit('receiveMessage', rows[0]);
    } catch (error) {
      console.error('Socket message lookup failed', error.message);
    }
  });

  socket.on('typing', async (_username, chatId) => {
    const numericChatId = Number(chatId);
    if (!Number.isSafeInteger(numericChatId) || numericChatId < 1) return;
    const room = String(numericChatId);
    if (!socket.rooms.has(room)) return;
    try {
      if (!(await isChatMember(numericChatId, socket.data.profileId))) return;
      socket
        .to(room)
        .emit('userTyping', {
          username: socket.data.user.username,
          chatId: numericChatId,
        });
    } catch (error) {
      console.error('Socket typing membership check failed', error.message);
    }
  });
});
server.listen(port, () => {
  console.log(`App is live on http://localhost:${port}`);
});
