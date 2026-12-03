const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config/prisma');

describe('Admin list users (KE-029)', () => {
  const createdEmails = [];

  afterEach(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
      createdEmails.length = 0;
    }
  });

  async function createAndLoginUser({
    name,
    email,
    password,
    roleName = 'Customer',
    isActive = true,
  }) {
    createdEmails.push(email);
    await request(app).post('/auth/register').send({ name, email, password });

    let role = await prisma.role.findFirst({ where: { roleName } });
    if (!role) {
      role = await prisma.role.create({ data: { roleName } });
    }

    await prisma.user.update({
      where: { email },
      data: { roleId: role.id, isActive },
    });

    const loginRes = await request(app).post('/auth/login').send({ email, password });
    return { loginRes, cookies: loginRes.headers['set-cookie'] };
  }

  test('StoreOwner can list users with search, role, active filter, and pagination', async () => {
    const ownerEmail = `owner_${Date.now()}@lurnexa.test`;
    const targetEmail = `searchable_${Date.now()}@lurnexa.test`;
    const password = 'Password123';

    const { cookies: ownerCookies } = await createAndLoginUser({
      name: 'Store Owner',
      email: ownerEmail,
      password,
      roleName: 'StoreOwner',
    });

    await createAndLoginUser({
      name: 'Searchable Doctor',
      email: targetEmail,
      password,
      roleName: 'Customer',
      isActive: true,
    });

    const res = await request(app).get('/admin/users').set('Cookie', ownerCookies).query({
      search: targetEmail,
      role: 'Customer',
      isActive: 'true',
      page: 1,
      limit: 10,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.users)).toBe(true);
    expect(res.body.data.users.length).toBe(1);
    expect(res.body.data.users[0].email).toBe(targetEmail);
    expect(res.body.data.users[0].password).toBeUndefined();
    expect(res.body.data.pagination.page).toBe(1);
  });

  test('rejects non-StoreOwner users with 403', async () => {
    const customerEmail = `customer_${Date.now()}@lurnexa.test`;
    const password = 'Password123';

    const { cookies: customerCookies } = await createAndLoginUser({
      name: 'Regular Customer',
      email: customerEmail,
      password,
      roleName: 'Customer',
    });

    const res = await request(app).get('/admin/users').set('Cookie', customerCookies);
    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });
});
