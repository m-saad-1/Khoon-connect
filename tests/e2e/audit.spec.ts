import {test,expect} from '@playwright/test';
test('two tabs, public response, offline refresh, mobile, dark mode and reset',async({context,page})=>{
 test.setTimeout(90_000);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');await page.getByRole('button',{name:'Run the 2-minute demo'}).click();const requestPath=new URL(page.url()).pathname;await page.goto('/settings');await page.getByRole('button',{name:'Pause'}).click();await page.goto(requestPath);
 const simulator=await context.newPage();await simulator.goto('/simulator');await expect(simulator.getByRole('heading',{name:'Donor phone simulator'})).toBeVisible();await expect(simulator.locator('.phone').first()).toBeVisible();
 const href=await simulator.locator('a[href*="/r/"]').first().getAttribute('href');expect(href).toBeTruthy();const response=await context.newPage();await response.goto(href!);await expect(response.getByText('Accept · Haan')).toBeVisible();await response.getByRole('button',{name:'Accept · Haan'}).click();await response.reload();await expect(response.getByText(/You accepted/)).toBeVisible();await page.goto(requestPath);await expect(page.getByText('1 of 2 units confirmed')).toBeVisible();const unknown=await context.newPage();await unknown.goto('/r/not-a-real-token');await expect(unknown.getByText('This demo link only works in the browser where the demo is running.')).toBeVisible();
 await response.close();await unknown.close();await page.goto('/settings');await simulator.goto('/settings');await expect.poll(async()=>{const texts=await Promise.all([page,simulator].map(p=>p.locator('.card').filter({hasText:'System health'}).textContent()));return texts.map(t=>t?.includes('Leader tab: Yes')?'Yes':'No').sort();},{timeout:12_000}).toEqual(['No','Yes']);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;await new Promise(resolve=>setTimeout(resolve,1200));});
 await context.setOffline(true);await page.goto('/overview');await expect(page.getByRole('heading',{name:'Coordinator overview'})).toBeVisible();await expect(page.getByText(/Map tiles unavailable offline/)).toBeVisible();await page.reload();await expect(page.getByRole('heading',{name:'Coordinator overview'})).toBeVisible();
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.emulateMedia({colorScheme:'dark'});expect(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(29, 23, 23)');
 await page.getByRole('button',{name:'Reset demo'}).click();await page.getByRole('button',{name:'Confirm'}).click();await expect(page.getByRole('heading',{name:/A blood donor is closer/})).toBeVisible();expect(errors).toEqual([]);
});
