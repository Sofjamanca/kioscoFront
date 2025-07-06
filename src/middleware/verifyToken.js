// src/middleware/verifyToken.js
const jwt = require("jsonwebtoken");

const verifyToken = (req, res, next) => {
    // 1. Try to get token from HTTP-only cookie
    const token = req.cookies.token;

    // 2. If no cookie, try to get from Authorization header (for cases like manual testing or if you mix auth methods)
    if (!token) {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith("Bearer ")) {
            const bearerToken = authHeader.split(" ")[1];
            // If token is found in header, proceed with it
            jwt.verify(bearerToken, process.env.JWT_SECRET, (err, user) => {
                if (err) return res.status(403).json({ message: "Token inválido" });
                req.user = user;
                next();
            });
            return; // Exit here as we handled with bearer token
        }
    }

    // If still no token found in cookie or header
    if (!token) {
        return res.status(401).json({ message: "Token requerido" });
    }

    // If token found in cookie, verify it
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: "Token inválido" });
        req.user = user;
        next();
    });
};

module.exports = verifyToken;