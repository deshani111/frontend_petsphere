import { APIRequestContext, expect, test } from '@playwright/test';

const basePayload = {
  role: 'owner',
  fullName: 'Invalid Test Payload',
  phoneNumber: '+94 77 123 4567',
  email: 'invalid-test@example.com',
  address: 'Invalid Test Address',
  password: 'Valid1!Password',
  confirmPassword: 'Valid1!Password',
};

async function postRegistration(
  request: APIRequestContext,
  payload: Record<string, unknown>
) {
  return request.post('/api/register', {
    data: payload,
  });
}

test.describe('Registration API validation', () => {
  test('rejects missing required fields', async ({ request }) => {
    const response = await postRegistration(request, {
      role: 'owner',
      phoneNumber: '+94 77 123 4567',
      email: 'invalid-test@example.com',
      address: 'Invalid Test Address',
      password: 'Valid1!Password',
      confirmPassword: 'Valid1!Password',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please fill in all required fields.',
    });
  });

  test('rejects an invalid account role', async ({ request }) => {
    const response = await postRegistration(request, {
      ...basePayload,
      role: 'admin',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please select a valid account type.',
    });
  });

  test('rejects an invalid email address', async ({ request }) => {
    const response = await postRegistration(request, {
      ...basePayload,
      email: 'invalid-email',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please provide a valid email address.',
    });
  });

  test('rejects an invalid phone number', async ({ request }) => {
    const response = await postRegistration(request, {
      ...basePayload,
      phoneNumber: 'not a phone number',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Please provide a valid phone number.',
    });
  });

  test('rejects a weak password', async ({ request }) => {
    const response = await postRegistration(request, {
      ...basePayload,
      password: 'weak',
      confirmPassword: 'weak',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message:
        'Password must be 8–16 characters and include uppercase, lowercase, and special characters.',
    });
  });

  test('rejects a password matching the email address', async ({ request }) => {
    const matchingEmailAndPassword = 'A!b@example.com';

    const response = await postRegistration(request, {
      ...basePayload,
      email: matchingEmailAndPassword,
      password: matchingEmailAndPassword,
      confirmPassword: matchingEmailAndPassword,
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Your password cannot be the same as your email address.',
    });
  });

  test('rejects mismatched passwords', async ({ request }) => {
    const response = await postRegistration(request, {
      ...basePayload,
      confirmPassword: 'Different1!',
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({
      message: 'Passwords do not match.',
    });
  });
});