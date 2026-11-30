// The sidebar lists partner profiles: people the user already has a chat with
// (from GET /chat/:profile_id or the `newChat` socket event) and language
// matches from discovery. Entries are keyed by profile id.

export const partnerFromChat = (chat) => ({
  id: chat.other_profile_id,
  user_id: chat.other_user_id,
  username: chat.other_username,
  image: chat.other_image,
  native_language_id: chat.other_native_language_id,
  learning_language_id: chat.other_learning_language_id,
});

// Concatenates the lists in order, keeping the first entry for each profile
// id and dropping the signed-in user's own profile.
export const mergePartners = (first, second, selfId) => {
  const seen = new Set([String(selfId)]);
  return [...first, ...second].filter((partner) => {
    const key = String(partner.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
