const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAuthToken } = require('../utils/jwt');

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return bearerToken;
    }
  }

  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }

  return null;
}

const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new ApiError(401, 'Authentication token is required', 'AUTH_REQUIRED');
  }

  const decoded = verifyAuthToken(token);

  if (decoded.jti) {
    const isRevoked = await RevokedToken.exists({ jti: decoded.jti });
    if (isRevoked) {
      throw new ApiError(401, 'Session has been logged out. Please log in again.', 'TOKEN_REVOKED');
    }
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User associated with token no longer exists', 'USER_NOT_FOUND');
  }

  req.user = user;
  req.auth = {
    token,
    jti: decoded.jti,
    exp: decoded.exp,
  };

  next();
});

module.exports = authenticate;

