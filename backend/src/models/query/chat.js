const connection = require('../../database/connection');
const { CustomError } = require('../../middleware/error');

const getAllChatsQuery = (profile_id) => {
  return connection.query(
    `SELECT DISTINCT c.*
     FROM chats c
     INNER JOIN chat_profiles cp ON cp.chat_id = c.id
     LEFT JOIN chat_profiles other_cp
       ON other_cp.chat_id = c.id AND other_cp.profile_id <> $1
     WHERE cp.profile_id = $1
       AND other_cp.profile_id IS NOT NULL`,
    [profile_id],
  );
};

const getProfileByUserNameQuery = (username) => {
  return connection.query(
    `SELECT p.id, p.user_id, p.image, p.learning_language_id , p.native_language_id
    FROM profiles p
    INNER JOIN users u ON p.user_id = u.id
    WHERE u.username = $1`,
    [username],
  );
};

const getAllChatsByProfileQuery = (profile_id) => {
  return connection.query(
    `SELECT c.id AS chat_id, c.name,
            other_profile.id AS other_profile_id,
            other_profile.user_id AS other_user_id,
            other_user.username AS other_username,
            other_profile.image AS other_image,
            other_profile.native_language_id AS other_native_language_id,
            other_profile.learning_language_id AS other_learning_language_id,
            last_message.id AS last_message_id,
            last_message.content AS last_message_content,
            last_message.sender_id AS last_message_sender_id,
            last_message.created_at AS last_message_at
     FROM chats c
     INNER JOIN chat_profiles cp ON cp.chat_id = c.id AND cp.profile_id = $1
     INNER JOIN chat_profiles other_cp
       ON other_cp.chat_id = c.id AND other_cp.profile_id <> $1
     INNER JOIN profiles other_profile ON other_profile.id = other_cp.profile_id
     INNER JOIN users other_user ON other_user.id = other_profile.user_id
     -- Latest message this profile can still see (skips messages deleted
     -- "for me" and anything before their delete-chat cutoff).
     LEFT JOIN LATERAL (
       SELECT m.id, m.content, m.sender_id, m.created_at
       FROM messages m
       WHERE m.chat_id = c.id
         AND NOT ($1 = ANY(COALESCE(m.deleted_for, '{}'::integer[])))
         AND (cp.deleted_at IS NULL OR m.created_at > cp.deleted_at)
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 1
     ) last_message ON true
     WHERE cp.profile_id = $1
       -- Chats this profile deleted stay hidden until a new message arrives.
       AND cp.deleted_by IS NOT TRUE
     ORDER BY last_message.created_at DESC NULLS LAST, c.id DESC`,
    [profile_id],
  );
};

const getProfilesByLanguageId = (learning_language_id, current_user_id) => {
  return connection.query(
    `SELECT u.username, p.id, p.user_id, p.image, p.learning_language_id, p.native_language_id
     FROM profiles p
     INNER JOIN users u ON p.user_id = u.id
     WHERE p.native_language_id = $1
       AND p.user_id <> $2`,
    [learning_language_id, current_user_id],
  );
};

const getMessageTranslationContext = (message_id, user_id) => {
  return connection.query(
    `SELECT m.content,
          sender.id AS sender_id,
          sender_language.name AS sender_native_language,
          receiver.id AS receiver_id,
          receiver_language.name AS receiver_native_language
     FROM messages m
     INNER JOIN profiles sender ON sender.id = m.sender_id
     INNER JOIN profiles receiver ON receiver.id = m.receiver_id
     INNER JOIN languages sender_language
       ON sender_language.id = sender.native_language_id
     INNER JOIN languages receiver_language
       ON receiver_language.id = receiver.native_language_id
     WHERE m.id = $1
       AND (sender.user_id = $2 OR receiver.user_id = $2)`,
    [message_id, user_id],
  );
};

const deleteMessageForQuery = (profile_id, message_id) => {
  return connection.query(
    `Update messages
     SET deleted_for = array_append(COALESCE(deleted_for, '{}')::integer[], $1::integer)
     where id=$2
       and NOT ($1::integer = ANY(COALESCE(deleted_for, '{}'::integer[])))
       and exists (
         select 1 from chat_profiles cp
         where cp.chat_id=messages.chat_id and cp.profile_id=$1
       )
     RETURNING*`,
    [profile_id, message_id],
  );
};

// const deleteMessageForQuery=(message_id)=>{
//   //need checks
//   return connection.query(`Update messages
//   set deleted_for=1
//   where id=$1 RETURNING*`,[message_id])
// }

const getMessages = (chat_id, profile_id) => {
  return checkIfExistsChatId({ chat_id, sender_id: profile_id }).then(
    ({ rows }) => {
      const { chat_exist, sender_member } = rows[0];
      if (!chat_exist) {
        throw new CustomError(`Chat with id=${chat_id} not found`, 404);
      }
      if (!sender_member) {
        throw new CustomError('You are not a participant in this chat', 403);
      }
      // "Delete chat" is per profile: deleted_at is this profile's history
      // cutoff, so messages from before it are never shown to them again.
      // Opening the chat no longer clears it (that used to bring back the
      // whole history).
      return connection.query(
        `select
     c.name as chat_name ,
     m.id, 
     m.content ,
     m.created_at,
     sender.id as sender_id ,
     receiver.id as receiver_id ,
     su.username as sender_username , 
     sender.image as sender_image,
     ru.username as receiver_username,
     cp.deleted_at 
     from messages m 
     inner join chats c
     on c.id = m.chat_id
     inner join profiles sender 
     on sender.id=m.sender_id 
     inner join users su 
     on su.id=sender.user_id
     inner join profiles receiver 
     on receiver.id=m.receiver_id
     inner join users ru 
     on ru.id=receiver.user_id 
     inner join chat_profiles cp
     on cp.chat_id=c.id
     where m.chat_id=$1 and cp.profile_id=$2 and NOT ($2 = ANY(COALESCE(m.deleted_for,'{}'::integer[])))
       and (cp.deleted_at is null or m.created_at > cp.deleted_at)
     order by m.created_at asc 
     `,
        [chat_id, profile_id],
      );
    },
  );
};

const checkIsDeletedChatQuery = (chat_id, profile_id) => {
  return connection.query(
    `SELECT deleted_by from chat_profiles where chat_id=$1 and profile_id=$2`,
    [chat_id, profile_id],
  );
};

const addChat_ProfileQuery = ({ name, profile_id, receiver_id }) => {
  if (receiver_id && receiver_id === profile_id) {
    throw new CustomError('you cant add chat to your self', 400);
  }

  if (!receiver_id) {
    return connection
      .query(`INSERT INTO chats(name) VALUES($1) RETURNING*`, [name || 'Chat'])
      .then(({ rows }) => ({
        rows,
        chat: rows[0],
        single: true,
      }))
      .then(({ rows, chat }) =>
        connection
          .query(
            `INSERT INTO chat_profiles(chat_id,profile_id)
       VALUES($1,$2) RETURNING*`,
            [chat.id, profile_id],
          )
          .then(() => ({ rows: [chat], chat, single: true })),
      );
  }

  // Find-or-create must be atomic: without the lock, two concurrent requests
  // for the same pair (double click, or both users opening the chat at once)
  // both see "no chat" and each insert one. The advisory lock is keyed on the
  // ordered pair so A->B and B->A serialize, and is released at COMMIT/ROLLBACK.
  const [low, high] = [Number(profile_id), Number(receiver_id)].sort(
    (a, b) => a - b,
  );

  return connection.connect().then((client) =>
    client
      .query('BEGIN')
      .then(() =>
        client.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', [
          low,
          high,
        ]),
      )
      .then(() =>
        client.query(
          `SELECT cp.chat_id, c.name
           FROM chat_profiles cp
           INNER JOIN chats c ON c.id = cp.chat_id
           WHERE cp.profile_id IN ($1, $2)
           GROUP BY cp.chat_id, c.name
           HAVING COUNT(DISTINCT cp.profile_id) = 2
           ORDER BY cp.chat_id
           LIMIT 1`,
          [profile_id, receiver_id],
        ),
      )
      .then(({ rows, rowCount }) => {
        if (rowCount > 0) {
          return { rows, existing: true };
        }

        return client
          .query(`INSERT INTO chats(name) VALUES($1) RETURNING* `, [
            name || 'Chat',
          ])
          .then((result) =>
            client.query(
              `INSERT INTO chat_profiles(chat_id,profile_id)
               VALUES($1,$2),($1,$3) RETURNING*`,
              [result.rows[0].id, profile_id, receiver_id],
            ),
          );
      })
      .then((result) => client.query('COMMIT').then(() => result))
      .catch((err) =>
        client
          .query('ROLLBACK')
          .catch(() => {})
          .then(() => {
            throw err;
          }),
      )
      .finally(() => client.release()),
  );
};
// const addChat_ProfileQuery=(chat_id,profile_id)=>{
//   return connection.query(`INSERT INTO chat_profiles(chat_id,profile_id) VALUES($1,$2) RETURNING* `,[chat_id,profile_id])
// }

const checkIfExistsChatId = ({ chat_id, sender_id, receiver_id }) => {
  return connection.query(
    `SELECT EXISTS(SELECT 1 FROM chats where id=$1) as chat_exist,
       EXISTS(SELECT 1 FROM profiles where id=$2) as sender_exist,
       EXISTS(SELECT 1 FROM profiles where id=$3) as receiver_exist,
       EXISTS(SELECT 1 FROM chat_profiles where chat_id=$1 and profile_id=$2) as sender_member,
       EXISTS(SELECT 1 FROM chat_profiles where chat_id=$1 and profile_id=$3) as receiver_member`,
    [chat_id, sender_id, receiver_id],
  );
};

const addMessage = ({ chat_id, content, sender_id, receiver_id }) => {
  return checkIfExistsChatId({ chat_id, sender_id, receiver_id }).then(
    (result) => {
      const {
        chat_exist,
        sender_exist,
        receiver_exist,
        sender_member,
        receiver_member,
      } = result.rows[0];
      if (!chat_exist) {
        throw new CustomError(`Chat with id=${chat_id} not found`, 404);
      }
      if (!sender_exist) {
        throw new CustomError(
          `Sender profile with id=${sender_id} not found`,
          404,
        );
      }
      if (!receiver_exist) {
        throw new CustomError(
          `Receiver profile with id=${receiver_id} not found`,
          404,
        );
      }
      if (!sender_member || !receiver_member) {
        throw new CustomError(
          'Both profiles must be participants in this chat',
          403,
        );
      }
      // A new message brings a chat back for anyone who deleted it (their
      // deleted_at cutoff stays, so only messages from now on are shown).
      // One statement, so the message and the un-hide commit together.
      return connection.query(
        `WITH inserted AS (
           INSERT INTO messages(chat_id, content, sender_id, receiver_id)
           VALUES($1,$2,$3,$4) RETURNING *
         ), unhidden AS (
           UPDATE chat_profiles SET deleted_by = false
           WHERE chat_id = $1 AND deleted_by = true
         )
         SELECT * FROM inserted`,
        [chat_id, content, sender_id, receiver_id],
      );
    },
  );
};

const editChatNameQuery = (id, name, profile_id) => {
  return connection.query(
    `UPDATE chats SET name=$1
     WHERE id=$2 AND EXISTS (
       SELECT 1 FROM chat_profiles WHERE chat_id=$2 AND profile_id=$3
     )
     RETURNING*`,
    [name, id, profile_id],
  );
};

const deleteChatForProfileQuery = (chat_id, profile_id) => {
  return connection.query(
    `update chat_profiles set deleted_by=true , deleted_at=Now()
     where chat_id=$1 and profile_id=$2 RETURNING chat_id`,
    [chat_id, profile_id],
  );
};

const deleteChat = (id) => {
  return connection.query(`DELETE FROM chats WHERE id=$1 RETURNING*`, [id]);
};

const deleteMessageQuery = (id, profile_id) => {
  return connection.query(
    `DELETE FROM messages WHERE id=$1 AND sender_id=$2 RETURNING*`,
    [id, profile_id],
  );
};

const restoreDeletedStatus = (chat_id, profile_id) => {
  return connection.query(
    `update chat_profiles set deleted_by=false, deleted_at=NULL
     where chat_id=$1 and profile_id=$2 RETURNING chat_id`,
    [chat_id, profile_id],
  );
};

module.exports = {
  addMessage,
  deleteChat,
  getProfilesByLanguageId,
  getMessageTranslationContext,
  getMessages,
  getAllChatsQuery,
  getAllChatsByProfileQuery,
  getProfileByUserNameQuery,
  addChat_ProfileQuery,
  deleteMessageQuery,
  editChatNameQuery,
  deleteChatForProfileQuery,
  checkIsDeletedChatQuery,
  restoreDeletedStatus,
  deleteMessageForQuery,
};
