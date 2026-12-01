import {test,expect} from '@playwright/test';

test('booking details preserves its desktop and mobile layout and opens the saved-location map',async({page})=>{
 await page.route('https://maps.google.com/**',route=>route.fulfill({contentType:'text/html',body:'<p>External map stub for layout test</p>'}));
 await page.goto('/design-preview/bookings');
 await expect(page.getByRole('heading',{name:'Booking #PS1042',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Requested care',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Payment details'})).toBeVisible();
 await expect(page.getByText('No payment recorded for this booking.')).toBeVisible();
 await expect(page.getByRole('img',{name:'Cooper',exact:true})).toBeVisible();
 await expect(page.getByRole('img',{name:'Luna',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Message sitter',exact:true})).toHaveAttribute('href','/owner/messages?bookingId=preview');
 await page.getByRole('button',{name:'Open care location map and address'}).click();
 const dialog=page.getByRole('dialog');
 await expect(dialog).toBeVisible();
 await expect(dialog.getByText('Sample address, Colombo 07, Sri Lanka',{exact:true})).toBeVisible();
 await expect(dialog.getByRole('link',{name:'Open in Google Maps'})).toHaveAttribute('href',/query=Sample%20address/);
 await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();
 await page.setViewportSize({width:1440,height:1000});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:'test-results/booking-details-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect(page.getByRole('heading',{name:'Booking #PS1042',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/booking-details-mobile.png',fullPage:true});
});
