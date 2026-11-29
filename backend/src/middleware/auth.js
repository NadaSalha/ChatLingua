const jwt = require("jsonwebtoken");
const {app}=require('../../config')
const path = require('path');
const fs = require('fs');
const envPath = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(envPath)) {
  require("env2")(envPath);
}

const JWT_SECRET = app.jwtSecret;

// Same shape as errorHandler, plus a code the frontend uses to detect an
// expired/invalid session. Never echo jwt internals back to the client.
const sendAuthError = (res, code, message) =>
  res.status(401).json({ success: false, message, error: message, code });

const authenticateToken = (req, res, next) => {
   // const authHeader = req.headers["authorization"];
  //const token = authHeader && authHeader.split(" ")[1];
  const token =req.cookies.token;
  if (!token)
    return sendAuthError(res, "AUTH_REQUIRED", "Please log in to continue.");

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return err.name === "TokenExpiredError"
        ? sendAuthError(res, "SESSION_EXPIRED", "Your session has expired. Please log in again.")
        : sendAuthError(res, "INVALID_SESSION", "Your session is invalid. Please log in again.");
    }
    req.user = user;
    next();
  });
};

module.exports = { authenticateToken };
