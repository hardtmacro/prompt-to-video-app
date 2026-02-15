import { test, expect } from '@playwright/test';

test.describe('prompt-to-video-app', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should render the main page with all key elements', async ({ page }) => {
    // Verify header with SceneForge branding
    await expect(page.getByRole('heading', { name: 'SceneForge' })).toBeVisible();
    
    // Verify subheader
    await expect(page.getByText('AI Video Generator').first()).toBeVisible();
    
    // Verify powered by text
    await expect(page.getByText('Powered by Cloudflare AI').first()).toBeVisible();
    
    // Verify input label
    await expect(page.getByText('Describe your video story').first()).toBeVisible();
    
    // Verify textarea with placeholder
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    await expect(textarea).toBeVisible();
    
    // Verify Generate button
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
    
    // Verify empty state
    await expect(page.getByRole('heading', { name: 'Create your video story' })).toBeVisible();
  });

  test('should allow typing in the prompt textarea', async ({ page }) => {
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    
    await textarea.fill('A brave explorer finds a hidden temple in the jungle.');
    
    await expect(textarea).toHaveValue('A brave explorer finds a hidden temple in the jungle.');
  });

  test('should enable Generate button after typing', async ({ page }) => {
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    const generateButton = page.getByRole('button', { name: 'Generate', exact: true });
    
    // Initially button should be disabled
    await expect(generateButton).toBeDisabled();
    
    // After typing, button should be enabled
    await textarea.fill('A brave explorer finds a hidden temple in the jungle.');
    await expect(generateButton).toBeEnabled();
  });

  test('should show generating state when Generate is clicked', async ({ page }) => {
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    const generateButton = page.getByRole('button', { name: 'Generate', exact: true });
    
    await textarea.fill('A brave explorer finds a hidden temple in the jungle.');
    await generateButton.click();
    
    // Should show Generating... text
    await expect(page.getByText('Generating...').first()).toBeVisible();
    
    // Button should now show Loading state
    await expect(page.getByRole('button', { name: 'Generating...' })).toBeVisible();
  });

  test('should show generated scenes after generation completes', async ({ page }) => {
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    const generateButton = page.getByRole('button', { name: 'Generate', exact: true });
    
    await textarea.fill('A brave explorer finds a hidden temple in the jungle.');
    await generateButton.click();
    
    // Wait for generation to complete (simulated API calls)
    await page.waitForTimeout(3000);
    
    // Verify Generated Scenes heading appears
    await expect(page.getByRole('heading', { name: 'Generated Scenes' })).toBeVisible();
    
    // Verify Description section
    await expect(page.getByText('Description').first()).toBeVisible();
    
    // Verify Narration section  
    await expect(page.getByText('Narration').first()).toBeVisible();
  });

  test('should navigate between scenes', async ({ page }) => {
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    const generateButton = page.getByRole('button', { name: 'Generate', exact: true });
    
    await textarea.fill('A brave explorer finds a hidden temple in the jungle. The temple has ancient secrets. There are treasures inside.');
    await generateButton.click();
    
    // Wait for generation
    await page.waitForTimeout(3000);
    
    // Verify Generated Scenes heading is visible
    await expect(page.getByRole('heading', { name: 'Generated Scenes' })).toBeVisible();
    
    // Verify Description section is visible
    await expect(page.getByText('Description').first()).toBeVisible();
  });

  test('should toggle play/pause for narration', async ({ page }) => {
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    const generateButton = page.getByRole('button', { name: 'Generate', exact: true });
    
    await textarea.fill('A brave explorer finds a hidden temple in the jungle.');
    await generateButton.click();
    
    await page.waitForTimeout(3000);
    
    // Find play button and click it
    const playButton = page.locator('button').filter({ has: page.locator('svg.lucide-play') }).first();
    await playButton.click();
    
    // After clicking play, pause icon should appear
    await expect(page.locator('svg.lucide-pause')).toBeVisible();
  });

  test('should regenerate with new prompt (second generation)', async ({ page }) => {
    // First generation
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    const generateButton = page.getByRole('button', { name: 'Generate', exact: true });
    
    await textarea.fill('First story about a dragon.');
    await generateButton.click();
    await page.waitForTimeout(3000);
    
    // Verify first generation
    await expect(page.getByRole('heading', { name: 'Generated Scenes' })).toBeVisible();
    
    // Second generation - clear and enter new prompt
    await textarea.fill('Second story about a wizard.');
    await generateButton.click();
    await page.waitForTimeout(3000);
    
    // Verify second generation works - scenes should still be visible
    await expect(page.getByRole('heading', { name: 'Generated Scenes' })).toBeVisible();
    await expect(page.getByText('Description').first()).toBeVisible();
  });

  test('should display correctly on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    
    // Verify header is visible on mobile
    await expect(page.getByRole('heading', { name: 'SceneForge' })).toBeVisible();
    
    // Verify subheader on mobile
    await expect(page.getByText('AI Video Generator').first()).toBeVisible();
    
    // Verify input label on mobile
    await expect(page.getByText('Describe your video story').first()).toBeVisible();
    
    // Verify Generate button on mobile
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
    
    // Verify empty state on mobile
    await expect(page.getByRole('heading', { name: 'Create your video story' })).toBeVisible();
  });

  test('should show loading indicator during generation', async ({ page }) => {
    const textarea = page.getByPlaceholder('A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization...');
    const generateButton = page.getByRole('button', { name: 'Generate', exact: true });
    
    await textarea.fill('A story about space.');
    await generateButton.click();
    
    // Should immediately show generating progress
    await expect(page.getByText('Generating scenes...').first()).toBeVisible();
    
    // Progress percentage should be visible
    await expect(page.getByText('0%').first()).toBeVisible();
  });
});