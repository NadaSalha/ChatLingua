// Every connected socket joins its owner's profile room (see index.js), so
// events for a user (e.g. a new chat) reach all their tabs, whichever chat
// rooms they have joined. Chat rooms are keyed by String(chatId) instead.
const profileRoom = (profileId) => `profile:${profileId}`;

module.exports = { profileRoom };
