import { test, expect } from '@playwright/test';

test.describe('PetSphere Registration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/register');
  });

  test('should display all registration fields', async ({ page }) => {
    await expect(page.locator('#fullName')).toBeVisible();
    await expect(page.locator('#phoneNumber')).toBeVisible();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#address')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.locator('#confirmPassword')).toBeVisible();

    await expect(
      page.getByRole('button', { name: 'Create my account' })
    ).toBeVisible();
  });

  test('should prevent submission when required fields are empty', async ({ page }) => {
    await page.getByRole('button', { name: 'Create my account' }).click();

    const invalidFields = page.locator('input[required]:invalid');

    await expect(invalidFields).not.toHaveCount(0);
    await expect(page).toHaveURL(/\/register/);
  });

  test('should reject an invalid email address', async ({ page }) => {
  const emailInput = page.locator('#email');

  await emailInput.fill('invalid-email');

  const isValid = await emailInput.evaluate(
    (element: HTMLInputElement) => element.checkValidity()
  );

  expect(isValid).toBe(false);
});

  test('should reject a password without required characters', async ({ page }) => {
    await page.locator('#fullName').fill('Test User');
    await page.locator('#phoneNumber').fill('0771234567');
    await page.locator('#email').fill('registration-test@example.com');
    await page.locator('#address').fill('Colombo 03');

    await page.locator('#password').fill('petsphere');
    await page.locator('#confirmPassword').fill('petsphere');

    await page.getByRole('button', { name: 'Create my account' }).click();

    await expect(page.getByRole('status')).toContainText(
      'Use 8–16 characters with an uppercase letter, lowercase letter, and special character.'
    );
  });

  test('should reject mismatched passwords', async ({ page }) => {
    await page.locator('#fullName').fill('Test User');
    await page.locator('#phoneNumber').fill('0771234567');
    await page.locator('#email').fill('registration-test@example.com');
    await page.locator('#address').fill('Colombo 03');

    await page.locator('#password').fill('Pets@1234');
    await page.locator('#confirmPassword').fill('Pets@5678');

    await page.getByRole('button', { name: 'Create my account' }).click();

    await expect(page.getByRole('status')).toContainText(
      'Passwords do not match.'
    );
  });
});
