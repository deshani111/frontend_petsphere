import {test,expect} from '@playwright/test';
const email=process.env.PETSPHERE_DEMO_EMAIL,password=process.env.PETSPHERE_DEMO_PASSWORD;
test.skip(!email||!password,'Set the dedicated demo sitter credentials to run authenticated messaging browser checks.');
test.beforeEach(async({context})=>{
 const login=await context.request.post('/api/auth/login',{data:{email,password}});
 expect(login.status()).toBe(200);
});
test('real sitter Messages route loads the unified inbox backend',async({page,context})=>{
 const inbox=await context.request.get('/api/messages');expect(inbox.ok()).toBe(true);expect(Array.isArray((await inbox.json()).conversations)).toBe(true);
 await page.goto('/sitter/messages');await expect(page.getByRole('heading',{name:'Messages',exact:true})).toBeVisible();
 await expect(page.getByPlaceholder('Search names or bookings')).toBeVisible();
});
test('shared inbox opens booking chats, sends through the API, and works on mobile',async({page})=>{
 // All send/read calls in this test are intercepted; no real messages are sent.
 const threads=[42,43].map(id=>({id:'booking:'+id,bookingId:String(id),userId:'100',name:id===42?'Browser Test Owner':'Second Test Owner',role:'Owner',photo:null,bookingStatus:'confirmed',preview:'Saved care discussion',sentAt:'2026-11-20T08:00:00Z',unread:1}));
 const rows=[{id:'1',text:'Please keep the usual feeding routine.',mine:false,seen:false,sentAt:'2026-11-20T08:00:00Z'}];
 await page.route('**/api/messages',route=>route.fulfill({json:{conversations:threads}}));
 await page.route('**/api/bookings/42/messages*',async route=>{const req=route.request();if(req.method()==='POST'){const row={id:'2',text:req.postDataJSON().text,mine:true,seen:false,sentAt:'2026-11-20T08:01:00Z'};rows.push(row);return route.fulfill({json:row});}if(req.method()==='PATCH')return route.fulfill({json:{ok:true}});return route.fulfill({json:{messages:rows,before:null}});});
 await page.route('**/api/bookings/43/messages*',route=>route.fulfill({json:{messages:[],before:null}}));
 await page.goto('/sitter/messages');
 await page.getByRole('button',{name:/Browser Test Owner/}).click();
 await expect(page.getByText('Please keep the usual feeding routine.',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'View booking'})).toHaveAttribute('href','/sitter/bookings/42');
 await page.getByRole('textbox',{name:'Message',exact:true}).fill('I will follow the saved care instructions.');
 await page.getByRole('button',{name:'Send message',exact:true}).click();
 await expect(page.getByText('I will follow the saved care instructions.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Second Test Owner/}).click();
 await expect(page.getByText('Start the conversation',{exact:true})).toBeVisible();
 await expect(page.getByText('Please keep the usual feeding routine.',{exact:true})).not.toBeVisible();
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.getByRole('link',{name:'Back to messages',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Messages',exact:true})).toBeVisible();
});
