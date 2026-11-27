import { APIRequestContext, expect, test } from '@playwright/test';

async function postLogin(
  request: APIRequestContext,
  payload: Record<string, unknown>
) {
  return request.post('/api/auth/login', {
    data: payload,
  });
}

test.describe('PetSphere login API validation', () => {
  test('rejects missing email and password', async ({ request }) => {
    const response = await postLogin(request, {});
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please enter your email and password.',
    });
  });

  test('rejects a missing password', async ({ request }) => {
    const response = await postLogin(request, {
      email: 'fictional-login-user@example.invalid',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please enter your email and password.',
    });
  });

  test('rejects a missing email', async ({ request }) => {
    const response = await postLogin(request, {
      password: 'FictionalPassword1!',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please enter your email and password.',
    });
  });

  test('rejects an invalid email format', async ({ request }) => {
    const response = await postLogin(request, {
      email: 'invalid-email',
      password: 'FictionalPassword1!',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please provide a valid email address.',
    });
  });

  test('rejects a fictional nonexistent email', async ({ request }) => {
    const response = await postLogin(request, {
      email: 'nonexistent-login-user@example.invalid',
      password: 'FictionalPassword1!',
      rememberMe: false,
    });
    const body = await response.json();

    expect(response.status()).toBe(401);
    expect(body).toEqual({
      message: 'Invalid email or password.',
    });
  });

  test('rejects an invalid JSON request body', async ({ request }) => {
    const response = await request.post('/api/auth/login', {
      headers: {
        'Content-Type': 'application/json',
      },
      data: Buffer.from('{"email":'),
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please submit valid login details.',
    });
  });
});
