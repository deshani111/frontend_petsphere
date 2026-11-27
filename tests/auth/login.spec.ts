import { expect, test } from '@playwright/test';

test.describe('PetSphere Login', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('displays email and password fields', async ({ page }) => {
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
  });

  test('displays the remember-me checkbox', async ({ page }) => {
    await expect(
      page.getByRole('checkbox', {
        name: 'Keep me signed in on this device',
      })
    ).toBeVisible();
  });

  test('displays the sign-in button', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: 'Sign in securely' })
    ).toBeVisible();
  });

  test('shows an error when email and password are empty', async ({ page }) => {
    await page.getByRole('button', { name: 'Sign in securely' }).click();

    await expect(page.getByRole('status')).toHaveText(
      'Please enter your email address and password.'
    );
  });

  test('shows an error for an invalid email format', async ({ page }) => {
    await page.getByLabel('Email address').fill('invalid-email');
    await page.getByLabel('Password', { exact: true }).fill('AnyPassword1!');

    await page.getByRole('button', { name: 'Sign in securely' }).click();

    await expect(page.getByRole('status')).toHaveText(
      'Please enter a valid email address.'
    );
  });

  test('toggles password visibility', async ({ page }) => {
    const password = page.getByLabel('Password', { exact: true });

    await password.fill('VisibilityTest1!');
    await expect(password).toHaveAttribute('type', 'password');

    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(
      page.getByRole('button', { name: 'Hide password' })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
  });

  test('shows an error for invalid credentials', async ({ page }) => {
    await page
      .getByLabel('Email address')
      .fill('nonexistent-login-user@example.invalid');
    await page
      .getByLabel('Password', { exact: true })
      .fill('FictionalPassword1!');

    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/auth/login') &&
        response.request().method() === 'POST'
    );

    await page.getByRole('button', { name: 'Sign in securely' }).click();

    const response = await responsePromise;
    expect(response.status()).toBe(401);

    await expect(page.getByRole('status')).toHaveText(
      'Invalid email or password.'
    );
  });
});