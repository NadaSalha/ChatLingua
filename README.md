# ChatLingua 🌍

**A Real-Time Multilingual Messaging Platform**

ChatLingua is a real-time messaging application designed to make communication easier across language barriers. It allows users to communicate through direct and group conversations, with on-demand message translation based on each user's preferred language.

The platform combines secure authentication, real-time communication, conversation management, and multilingual support to provide a seamless messaging experience.

---

## ✨ Key Features

### 🔐 Authentication & User Management
- User registration and secure sign-in.
- Session management and protected routes.
- Authentication and role-based authorization.
- User profiles with customizable preferred languages.

### 💬 Real-Time Messaging
- One-to-one conversations.
- Group conversations and member management.
- Instant message delivery using WebSockets.
- Online and offline presence indicators.
- Real-time typing indicators.
- Message read receipts.
- Notifications for new messages and read events.

### 🌐 Multilingual Communication
- Support for multiple preferred languages.
- Message language detection and tracking.
- On-demand message translation.
- Translate buttons displayed when the original message language differs from the reader's preferred language.
- Optional automatic translation settings per conversation.
- Pluggable translation provider architecture.

### 👥 Conversation Management
- Create and manage direct conversations.
- Create groups and invite participants.
- Manage group members based on permissions.
- Restrict conversation access to authorized members.
- Support for owner and member roles.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React, Next.js, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Real-Time Communication | Socket.IO |
| API Communication | REST APIs |
| Testing | Jest, Supertest |
| Version Control | Git, GitHub |

---

## 🏗️ System Architecture

ChatLingua follows a client-server architecture with separate responsibilities for the frontend, backend, real-time communication, and data storage.

### Frontend
- Component-based user interface.
- Session and application state management.
- Conversation and message management.
- Multilingual interface support.
- Responsive user experience.

### Backend
- RESTful APIs for authentication and user management.
- Conversation and membership management.
- Message handling and authorization.
- Translation service integration.
- Input validation and error handling.

### Real-Time Layer
- WebSocket-based communication using Socket.IO.
- Live message delivery.
- User presence tracking.
- Typing indicators.
- Conversation room management.
- Message read acknowledgements.

### Database
A relational database stores and manages the application's core data, including:

- Users and profiles.
- Conversations.
- Conversation memberships.
- Messages.
- Message read receipts.
- Translation metadata.

---

## 🔒 Authentication & Authorization

Security is an essential part of ChatLingua.

The application separates authentication from authorization:

- **Authentication:** Verifies the identity of users.
- **Authorization:** Determines which actions users are allowed to perform.

### User Roles

| Role | Permissions |
|---|---|
| Standard User | Create conversations, send messages, and manage conversations according to assigned permissions. |
| Administrator | Perform moderation tasks and manage users when necessary. |

### Access Control

- Only conversation members can access their conversations.
- Only authorized users can manage conversation members.
- Conversation owners and administrators have additional management permissions.
- Protected API endpoints enforce authorization checks.

---

## 🌍 Translation System

ChatLingua is designed to support communication between users who speak different languages.

Each user has a preferred language, which is used as the target language for message translation.

### How It Works

1. A user selects their preferred language.
2. Each message retains its original language.
3. The application compares the message language with the recipient's preferred language.
4. If the languages differ, a **Translate** button appears.
5. The user can request a translation and view the translated message.

The translation functionality uses an abstraction layer that allows different translation providers to be integrated without changing the core messaging logic.

A mock translation provider can also be used during development and testing.

---

## 🗄️ Database Design

The application uses a relational data model built around the following entities:

| Entity | Description |
|---|---|
| Users | Stores user profiles, credentials, roles, and preferred languages. |
| Conversations | Stores direct and group conversation information. |
| Conversation Memberships | Connects users to conversations and defines their permissions. |
| Messages | Stores message content, sender, language, and timestamps. |
| Message Reads | Tracks which users have read specific messages and when. |

This structure supports conversation management, access control, and real-time messaging operations.

---

## ⚡ Real-Time Communication Flow

ChatLingua uses Socket.IO to support real-time interactions.

The communication flow includes:

1. Users join a conversation room when opening a conversation.
2. Users leave the room when navigating away.
3. New messages are broadcast to connected conversation members.
4. Typing events notify other participants when someone is composing a message.
5. Presence events reflect users' connection status.
6. Read acknowledgements update message read receipts.

Conversation access is validated to ensure that only authorized members can participate.

---

## 🧪 Testing & Quality Assurance

Testing is an important part of maintaining application reliability.

The project focuses on:

- **Unit Testing:** Authentication, authorization, message handling, and translation logic.
- **Integration Testing:** Registration, sign-in, conversation creation, messaging, and translation workflows.
- **Real-Time Testing:** Message delivery, presence, typing indicators, and read receipts.
- **Performance Testing:** Handling message bursts and translation requests.

---

## 🔐 Security Considerations

The application is designed with security best practices in mind:

- Secure password hashing.
- Safe session and token handling.
- Protected API endpoints.
- Strict authorization checks.
- Input validation and message size limits.
- Rate limiting for sensitive operations.
- CORS configuration and security headers.
- HTTPS for production environments.
- Audit logging for administrative actions.

---

## 🚀 Future Improvements

The following features are planned for future development:

- [ ] Conversation-level automatic translation.
- [ ] User-level default translation preferences.
- [ ] File and media sharing with previews.
- [ ] Message search and filtering.
- [ ] Push notifications.
- [ ] User blocking and reporting.
- [ ] Administration dashboard.
- [ ] System health monitoring and analytics.

---

## ⚙️ Configuration

The application requires environment-specific configuration for the frontend and backend.

Typical configuration includes:

- Database connection settings.
- Authentication and session secrets.
- Frontend and backend URLs.
- Server host and port.
- CORS allowed origins.
- Translation provider credentials.
- File size and rate limits.

**Note:** Keep sensitive credentials in environment variables and never commit `.env` files or API secrets to the repository.

---

## 🤝 Contributing

Contributions, suggestions, and bug reports are welcome.

If you would like to contribute:

1. Fork the repository.
2. Create a new feature branch.
3. Make your changes.
4. Test your changes.
5. Submit a Pull Request with a clear description.

---

## 📄 License

This project is intended to be open-source friendly.

A suitable open-source license should be selected and included in the repository.

---

**ChatLingua — Breaking language barriers, one message at a time.** 🌍
