const jwt = require('jsonwebtoken');
const {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies,
} = require('../src/utils/auth');

describe('Password hashing and JWT utilities (KE-020)', () => {
  test('hashes and verifies password, signs 15m access & 7d refresh tokens, and sets cookies', async () => {
    const plain = 'DentalClinic@123';
    const hash = await hashPassword(plain);

    expect(hash).not.toBe(plain);
    await expect(verifyPassword(plain, hash)).resolves.toBe(true);
    await expect(verifyPassword('WrongPassword', hash)).resolves.toBe(false);

    const accessToken = signAccessToken({ sub: 1, role: 'Customer', email: 'doc@example.com' });
    const refreshToken = signRefreshToken({ sub: 1, role: 'Customer' });

    const decodedAccess = verifyAccessToken(accessToken);
    const decodedRefresh = verifyRefreshToken(refreshToken);

    expect(String(decodedAccess.sub)).toBe('1');
    expect(decodedAccess.exp - decodedAccess.iat).toBe(15 * 60);
    expect(decodedRefresh.exp - decodedRefresh.iat).toBe(7 * 24 * 60 * 60);

    const cookieCalls = [];
    const resMock = {
      cookie: (name, value, options) => cookieCalls.push({ name, value, options }),
      clearCookie: jest.fn(),
    };

    setAuthCookies(resMock, { accessToken, refreshToken });

    const accessCookie = cookieCalls.find((c) => c.name === ACCESS_COOKIE_NAME);
    const refreshCookie = cookieCalls.find((c) => c.name === REFRESH_COOKIE_NAME);

    expect(accessCookie.options.httpOnly).toBe(true);
    expect(typeof accessCookie.options.secure).toBe('boolean');
    expect(accessCookie.options.sameSite).toBeTruthy();
    expect(accessCookie.options.maxAge).toBe(15 * 60 * 1000);

    expect(refreshCookie.options.httpOnly).toBe(true);
    expect(typeof refreshCookie.options.secure).toBe('boolean');
    expect(refreshCookie.options.sameSite).toBeTruthy();
    expect(refreshCookie.options.maxAge).toBe(7 * 24 * 60 * 60 * 1000);

    clearAuthCookies(resMock);
    expect(resMock.clearCookie).toHaveBeenCalledTimes(2);
  });

  test('applies the configured cookie domain when setting and clearing auth cookies', () => {
    const previousDomain = process.env.COOKIE_DOMAIN;
    process.env.COOKIE_DOMAIN = '.lurnexa.test';

    try {
      jest.isolateModules(() => {
        const {
          setAuthCookies: setCookies,
          clearAuthCookies: clearCookies,
        } = require('../src/utils/auth');

        const cookieCalls = [];
        const clearCalls = [];
        const response = {
          cookie: (...args) => cookieCalls.push(args),
          clearCookie: (...args) => clearCalls.push(args),
        };

        setCookies(response, { accessToken: 'access', refreshToken: 'refresh' });
        clearCookies(response);

        expect(cookieCalls).toHaveLength(2);
        expect(cookieCalls[0][2].domain).toBe('.lurnexa.test');
        expect(cookieCalls[1][2].domain).toBe('.lurnexa.test');
        expect(clearCalls).toHaveLength(2);
        expect(clearCalls[0][1].domain).toBe('.lurnexa.test');
        expect(clearCalls[1][1].domain).toBe('.lurnexa.test');
      });
    } finally {
      if (previousDomain === undefined) {
        delete process.env.COOKIE_DOMAIN;
      } else {
        process.env.COOKIE_DOMAIN = previousDomain;
      }
    }
  });

  test('rejects invalid or expired tokens with 401', () => {
    expect(() => verifyAccessToken('invalid.jwt.token')).toThrow();

    try {
      verifyAccessToken('invalid.jwt.token');
    } catch (err) {
      expect(err.statusCode).toBe(401);
    }

    const expiredAccess = jwt.sign(
      { sub: 1 },
      process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-in-prod-123456',
      { expiresIn: -10 }
    );
    expect(() => verifyAccessToken(expiredAccess)).toThrow();
  });
});
