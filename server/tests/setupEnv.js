process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "jest-only-secret-for-auth-tests-with-more-than-32-characters";
process.env.JWT_EXPIRES_IN = "1h";
process.env.JWT_EXPIRES_IN_SECONDS = "3600";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.BASE_URL = "http://localhost:5000";
